using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using SirinduzDeckStudio.Controls;
using SirinduzDeckStudio.Services;

namespace SirinduzDeckStudio.Views
{
    public partial class SettingsView : UserControl
    {
        private const string VirtualHost = "studio.local";
        private static readonly JsonSerializerOptions JsonOptions = new()
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        };

        public event Func<Task>? DevicesRefreshRequested;

        private readonly Panel _tabBar = new();
        private readonly RadiusButton _btnTabDevice = new();
        private readonly RadiusButton _btnTabStudio = new();
        private readonly Panel _pnlDeviceHost = new();
        private readonly Panel _pnlStudioHost = new();
        private readonly Label _lblPlaceholderTitle = new();
        private readonly Label _lblPlaceholderSub = new();

        private WebView2? _webView;
        private Task? _initTask;
        private bool _webReady;
        private readonly ContextGate _gate = new();
        private string _mappedFolder = string.Empty;
        private StudioApiClient? _apiClient;
        private string _serverProjectPath = string.Empty;
        private int _serverPort = 3000;
        private DeviceInfo? _activeDevice;
        private string _activeTab = "device";

        public SettingsView()
        {
            InitializeComponent();
            SetStyle(ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw, true);
            DoubleBuffered = true;
            btnBrowseMobile.Click += (_, _) => BrowseFolder(txtMobilePath);
            btnBrowseServer.Click += (_, _) => BrowseFolder(txtServerPath);
            SetupTabs();
        }

        protected override void OnPaintBackground(PaintEventArgs e)
        {
            Theme.PaintAmbientBackdrop(this, e.Graphics, glassPanelTint: false);
        }

        private void SetupTabs()
        {
            List<Control> studioControls = Controls.Cast<Control>().ToList();
            Controls.Clear();
            AutoScroll = false;

            Theme.EnableDoubleBuffer(_pnlStudioHost);
            Theme.EnableDoubleBuffer(_pnlDeviceHost);
            Theme.EnableDoubleBuffer(_tabBar);

            _pnlStudioHost.Dock = DockStyle.Fill;
            _pnlStudioHost.AutoScroll = true;
            _pnlStudioHost.BackColor = Theme.BgMain;
            _pnlStudioHost.Padding = new Padding(0, 12, 0, 12);
            _pnlStudioHost.Paint += (_, e) => Theme.PaintAmbientBackdrop(_pnlStudioHost, e.Graphics, glassPanelTint: false);
            _pnlStudioHost.Scroll += (_, _) => _pnlStudioHost.Invalidate();
            foreach (Control c in studioControls)
            {
                _pnlStudioHost.Controls.Add(c);
            }

            _pnlDeviceHost.Dock = DockStyle.Fill;
            _pnlDeviceHost.BackColor = Theme.BgMain;
            _pnlDeviceHost.Paint += (_, e) => Theme.PaintAmbientBackdrop(_pnlDeviceHost, e.Graphics, glassPanelTint: false);

            _lblPlaceholderTitle.AutoSize = true;
            _lblPlaceholderTitle.BackColor = Color.Transparent;
            _lblPlaceholderTitle.Font = new Font("Segoe UI Semibold", 13F);
            _lblPlaceholderTitle.ForeColor = Theme.TextPrimary;
            _lblPlaceholderTitle.Location = new Point(24, 28);
            _lblPlaceholderTitle.Visible = false;

            _lblPlaceholderSub.AutoSize = true;
            _lblPlaceholderSub.BackColor = Color.Transparent;
            _lblPlaceholderSub.Font = new Font("Segoe UI", 9.5F);
            _lblPlaceholderSub.ForeColor = Theme.TextMuted;
            _lblPlaceholderSub.Location = new Point(24, 58);
            _lblPlaceholderSub.Visible = false;

            _pnlDeviceHost.Controls.Add(_lblPlaceholderTitle);
            _pnlDeviceHost.Controls.Add(_lblPlaceholderSub);

            _tabBar.Dock = DockStyle.Top;
            _tabBar.Height = 46;
            _tabBar.BackColor = Theme.BgMain;
            _tabBar.Padding = new Padding(0, 0, 0, 8);
            _tabBar.Paint += (_, e) =>
            {
                Theme.PaintAmbientBackdrop(_tabBar, e.Graphics, glassPanelTint: false);
                using Pen p = new(Theme.GlassBorder, 1);
                e.Graphics.DrawLine(p, 0, _tabBar.Height - 1, _tabBar.Width, _tabBar.Height - 1);
            };

            _btnTabDevice.Text = "Cihaz Ayarları";
            _btnTabDevice.Size = new Size(146, 34);
            _btnTabDevice.Location = new Point(0, 2);
            _btnTabDevice.BorderRadius = 9;
            _btnTabDevice.BorderColor = Color.Transparent;
            _btnTabDevice.Font = new Font("Segoe UI Semibold", 9.5F);
            _btnTabDevice.Cursor = Cursors.Hand;
            _btnTabDevice.Click += async (_, _) =>
            {
                SwitchTab("device");
                if (_apiClient != null && !string.IsNullOrWhiteSpace(_serverProjectPath))
                {
                    await LoadContextAsync(_apiClient, _serverProjectPath, _serverPort, _activeDevice);
                }
            };

            _btnTabStudio.Text = "PC Stüdyo";
            _btnTabStudio.Size = new Size(132, 34);
            _btnTabStudio.Location = new Point(154, 2);
            _btnTabStudio.BorderRadius = 9;
            _btnTabStudio.BorderColor = Color.Transparent;
            _btnTabStudio.Font = new Font("Segoe UI Semibold", 9.5F);
            _btnTabStudio.Cursor = Cursors.Hand;
            _btnTabStudio.Click += (_, _) => SwitchTab("studio");

            _tabBar.Controls.Add(_btnTabDevice);
            _tabBar.Controls.Add(_btnTabStudio);

            Controls.Add(_pnlDeviceHost);
            Controls.Add(_pnlStudioHost);
            Controls.Add(_tabBar);

            SwitchTab("device");
        }

        private void SwitchTab(string tab)
        {
            _activeTab = tab;
            bool isDevice = tab == "device";

            _pnlDeviceHost.Visible = isDevice;
            _pnlStudioHost.Visible = !isDevice;

            _btnTabDevice.FillColor = isDevice ? Theme.Blue : Theme.BgSecondary;
            _btnTabDevice.HoverColor = isDevice ? Theme.BlueHover : Theme.BgSecondaryHover;
            _btnTabDevice.ForeColor = isDevice ? Theme.TextPrimary : Theme.TextMuted;

            _btnTabStudio.FillColor = !isDevice ? Theme.Blue : Theme.BgSecondary;
            _btnTabStudio.HoverColor = !isDevice ? Theme.BlueHover : Theme.BgSecondaryHover;
            _btnTabStudio.ForeColor = !isDevice ? Theme.TextPrimary : Theme.TextMuted;
        }

        public async Task PrewarmAsync(StudioApiClient apiClient, string serverProjectPath, int serverPort, DeviceInfo? activeDevice)
        {
            _apiClient = apiClient;
            _serverProjectPath = serverProjectPath;
            _serverPort = serverPort;
            _activeDevice = activeDevice;

            string uiFolder = string.IsNullOrWhiteSpace(serverProjectPath)
                ? string.Empty
                : Path.Combine(serverProjectPath, "studio-ui");
            string entryFile = string.IsNullOrWhiteSpace(uiFolder)
                ? string.Empty
                : Path.Combine(uiFolder, "settings-editor.html");

            if (string.IsNullOrWhiteSpace(entryFile) || !File.Exists(entryFile)) return;
            await EnsureWebViewAsync(uiFolder, showErrorPlaceholder: false);
        }

        public async Task LoadContextAsync(StudioApiClient apiClient, string serverProjectPath, int serverPort, DeviceInfo? activeDevice)
        {
            _apiClient = apiClient;
            _serverProjectPath = serverProjectPath;
            _serverPort = serverPort;
            _activeDevice = activeDevice;

            if (_activeTab != "device")
            {
                return;
            }

            string uiFolder = string.IsNullOrWhiteSpace(serverProjectPath)
                ? string.Empty
                : Path.Combine(serverProjectPath, "studio-ui");
            string entryFile = string.IsNullOrWhiteSpace(uiFolder)
                ? string.Empty
                : Path.Combine(uiFolder, "settings-editor.html");

            if (string.IsNullOrWhiteSpace(entryFile) || !File.Exists(entryFile))
            {
                ShowPlaceholder(
                    "Cihaz Ayarları Editörü Hazır Değil",
                    "SirinduzDeckServer/studio-ui/settings-editor.html bulunamadı.");
                return;
            }

            await EnsureWebViewAsync(uiFolder, showErrorPlaceholder: true);
            if (_webReady)
            {
                await PushContextToWebAsync();
            }
        }

        public async Task UpdateActiveDeviceAsync(DeviceInfo? activeDevice, int serverPort)
        {
            _activeDevice = activeDevice;
            _serverPort = serverPort;

            if (_webReady)
            {
                await PushContextToWebAsync();
            }
        }

        private Task EnsureWebViewAsync(string uiFolder, bool showErrorPlaceholder)
        {
            if (_webView != null && _webView.CoreWebView2 != null)
            {
                if (!string.Equals(_mappedFolder, uiFolder, StringComparison.OrdinalIgnoreCase))
                {
                    _mappedFolder = uiFolder;
                    _webView.CoreWebView2.SetVirtualHostNameToFolderMapping(
                        VirtualHost,
                        uiFolder,
                        CoreWebView2HostResourceAccessKind.Allow);
                    _webReady = false;
                    _webView.CoreWebView2.Navigate($"https://{VirtualHost}/settings-editor.html");
                }
                ShowWebView();
                return Task.CompletedTask;
            }

            if (_initTask != null && !_initTask.IsCompleted)
            {
                return _initTask;
            }

            _initTask = InitWebViewInternalAsync(uiFolder, showErrorPlaceholder);
            return _initTask;
        }

        private async Task InitWebViewInternalAsync(string uiFolder, bool showErrorPlaceholder)
        {
            try
            {
                if (!IsHandleCreated) CreateControl();
                if (!_pnlDeviceHost.IsHandleCreated) _pnlDeviceHost.CreateControl();

                _webView = new WebView2
                {
                    Dock = DockStyle.Fill,
                    DefaultBackgroundColor = Color.FromArgb(11, 14, 22)
                };

                _pnlDeviceHost.Controls.Add(_webView);
                _webView.CreateControl();
                ShowWebView();

                CoreWebView2Environment env = await SharedWebViewEnv.GetAsync();
                if (IsDisposed || _webView.IsDisposed) return;

                await _webView.EnsureCoreWebView2Async(env);
                if (IsDisposed || _webView.IsDisposed || _webView.CoreWebView2 == null) return;

                _webView.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
                _webView.CoreWebView2.Settings.AreDevToolsEnabled = true;
                _webView.CoreWebView2.Settings.IsStatusBarEnabled = false;

                _mappedFolder = uiFolder;
                _webView.CoreWebView2.SetVirtualHostNameToFolderMapping(
                    VirtualHost,
                    uiFolder,
                    CoreWebView2HostResourceAccessKind.Allow);

                _webView.CoreWebView2.WebMessageReceived += CoreWebView2_WebMessageReceived;
                _webView.CoreWebView2.Navigate($"https://{VirtualHost}/settings-editor.html");
            }
            catch (Exception ex)
            {
                _initTask = null;
                if (showErrorPlaceholder) ShowPlaceholder("WebView2 Başlatılamadı", ex.Message);
            }
        }

        private async void CoreWebView2_WebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            try
            {
                using JsonDocument doc = JsonDocument.Parse(e.WebMessageAsJson);
                JsonElement root = doc.RootElement;
                string type = root.TryGetProperty("type", out JsonElement typeProp)
                    ? typeProp.GetString() ?? string.Empty
                    : string.Empty;

                if (type == "ready")
                {
                    _webReady = true;
                    _gate.Reset();
                    await PushContextToWebAsync();
                }
                else if (type == "reloadProfile")
                {
                    _gate.Reset();
                    if (DevicesRefreshRequested != null)
                    {
                        await DevicesRefreshRequested.Invoke();
                    }
                    await PushContextToWebAsync();
                }
                else if (type == "saveProfile")
                {
                    string requestId = root.TryGetProperty("requestId", out JsonElement reqProp)
                        ? reqProp.GetString() ?? string.Empty
                        : string.Empty;

                    if (_apiClient == null || _activeDevice == null || !_activeDevice.Online)
                    {
                        PostToWeb(new
                        {
                            type = "saveResult",
                            requestId,
                            ok = false,
                            error = "Ayarları değiştirmek için telefonun bağlı olması gerekir."
                        });
                        return;
                    }

                    if (!root.TryGetProperty("profile", out JsonElement profileEl))
                    {
                        PostToWeb(new { type = "saveResult", requestId, ok = false, error = "Profil verisi eksik." });
                        return;
                    }

                    string payload = JsonSerializer.Serialize(new
                    {
                        profile = profileEl,
                        source = "studio"
                    }, JsonOptions);

                    bool ok = await _apiClient.SaveProfileJsonAsync(_serverPort, _activeDevice.DeviceId, payload);
                    if (ok) ContextGate.Invalidate();
                    PostToWeb(new
                    {
                        type = "saveResult",
                        requestId,
                        ok,
                        updatedAt = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
                        error = ok ? string.Empty : "Sunucuya kaydedilemedi."
                    });
                }
            }
            catch (Exception ex)
            {
                PostToWeb(new { type = "bridgeError", message = ex.Message });
            }
        }

        private async Task PushContextToWebAsync()
        {
            if (!_webReady || _webView?.CoreWebView2 == null) return;

            DeviceInfo? device = _activeDevice;
            int port = _serverPort;
            string key = ContextGate.KeyFor(device, port);
            if (_gate.IsFresh(key)) return;
            var (ticket, revision) = _gate.Begin();

            if (_apiClient == null || device == null || !device.Online)
            {
                if (!_gate.Commit(key, string.Empty, revision)) return;
                PostToWeb(new
                {
                    type = "context",
                    serverPort = port,
                    device = (object?)null,
                    updatedAt = 0L,
                    profile = (object?)null
                });
                return;
            }

            try
            {
                string? rawJson = await _apiClient.GetProfileJsonAsync(port, device.DeviceId);
                if (!_gate.IsLatest(ticket)) return;
                if (string.IsNullOrWhiteSpace(rawJson))
                {
                    _gate.Reset();
                    PostToWeb(new
                    {
                        type = "context",
                        serverPort = port,
                        device,
                        updatedAt = 0L,
                        profile = (object?)null,
                        error = "Profil alınamadı. Sunucunun açık olduğundan emin olun."
                    });
                    return;
                }

                if (!_gate.Commit(key, rawJson, revision)) return;

                using JsonDocument doc = JsonDocument.Parse(rawJson);
                JsonElement root = doc.RootElement;
                long updatedAt = root.TryGetProperty("updatedAt", out JsonElement updProp) && updProp.ValueKind == JsonValueKind.Number
                    ? updProp.GetInt64()
                    : 0L;
                JsonElement? profile = root.TryGetProperty("profile", out JsonElement profProp)
                    ? profProp.Clone()
                    : null;

                PostToWeb(new
                {
                    type = "context",
                    serverPort = port,
                    device,
                    updatedAt,
                    profile
                });
            }
            catch (Exception ex)
            {
                if (!_gate.IsLatest(ticket)) return;
                _gate.Reset();
                PostToWeb(new
                {
                    type = "context",
                    serverPort = port,
                    device,
                    updatedAt = 0L,
                    profile = (object?)null,
                    error = ex.Message
                });
            }
        }

        private void PostToWeb(object payload)
        {
            if (_webView?.CoreWebView2 == null) return;
            string json = JsonSerializer.Serialize(payload, JsonOptions);
            _webView.CoreWebView2.PostWebMessageAsJson(json);
        }

        private void ShowWebView()
        {
            _lblPlaceholderTitle.Visible = false;
            _lblPlaceholderSub.Visible = false;
            if (_webView != null)
            {
                _webView.Visible = true;
                _webView.BringToFront();
            }
        }

        private void ShowPlaceholder(string title, string subtitle)
        {
            if (_webView != null) _webView.Visible = false;
            _lblPlaceholderTitle.Text = title;
            _lblPlaceholderSub.Text = subtitle;
            _lblPlaceholderTitle.Visible = true;
            _lblPlaceholderSub.Visible = true;
            _lblPlaceholderTitle.BringToFront();
            _lblPlaceholderSub.BringToFront();
        }

        public void LoadFromConfig(AppConfig config)
        {
            txtMobilePath.InputText = config.MobileProjectPath;
            txtServerPath.InputText = config.ServerProjectPath;
            numServerPort.Value = Math.Clamp(config.ServerPort, (int)numServerPort.Minimum, (int)numServerPort.Maximum);
            chkDevMode.Checked = config.DeveloperMode;
            chkAutoStartServer.Checked = config.AutoStartServer;
            chkMinimizeToTray.Checked = config.MinimizeToTray;
            chkStartWithWindows.Checked = config.StartWithWindows;
        }

        public void ApplyToConfig(AppConfig config)
        {
            config.MobileProjectPath = txtMobilePath.InputText.Trim();
            config.ServerProjectPath = txtServerPath.InputText.Trim();
            config.ServerPort = (int)numServerPort.Value;
            config.DeveloperMode = chkDevMode.Checked;
            config.AutoStartServer = chkAutoStartServer.Checked;
            config.MinimizeToTray = chkMinimizeToTray.Checked;
            config.StartWithWindows = chkStartWithWindows.Checked;
        }

        public void ShowSavedMessage(string text)
        {
            lblSettingsStatus.Text = text;
            Task.Delay(2500).ContinueWith(_ =>
            {
                if (!IsDisposed && IsHandleCreated)
                {
                    BeginInvoke(() => lblSettingsStatus.Text = string.Empty);
                }
            });
        }

        private static void BrowseFolder(RadiusTextBox target)
        {
            using FolderBrowserDialog dlg = new();
            if (Directory.Exists(target.InputText))
            {
                dlg.InitialDirectory = target.InputText;
            }
            if (dlg.ShowDialog() == DialogResult.OK)
            {
                target.InputText = dlg.SelectedPath;
            }
        }
    }
}
