using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using QRCoder;
using SirinduzDeckStudio.Controls;
using SirinduzDeckStudio.Services;

namespace SirinduzDeckStudio.Views
{
    public partial class LauncherView : UserControl
    {
        private const string VirtualHost = "launcher.local";
        private const int MaxLogLines = 500;
        private static readonly JsonSerializerOptions JsonOptions = new()
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        };

        private readonly WebView2 _webView = new();
        private Task? _initTask;
        private bool _webReady;
        private string _activeTab = "server";
        private int _serverPort = 3000;
        private string _localIp = "127.0.0.1";
        private string _serverDir = string.Empty;
        private string _stdoutToken = string.Empty;
        private string _stdoutTokenDir = string.Empty;
        private ServiceState _serverState = ServiceState.Stopped;
        private ServiceState _expoState = ServiceState.Stopped;
        private bool _developerMode = true;
        private string _currentQrUrl = string.Empty;
        private string _qrBase64 = string.Empty;
        private readonly List<(string Time, string Message, string Color)> _serverLogs = new();
        private readonly List<(string Time, string Message, string Color)> _expoLogs = new();

        public string ActiveLogTab => _activeTab;
        public ServiceState ServerState => _serverState;
        public ServiceState ExpoState => _expoState;
        public bool IsServerRunning => _serverState == ServiceState.Running;
        public bool IsExpoRunning => _expoState == ServiceState.Running;
        public string CurrentQrUrl => _currentQrUrl;
        public bool ExpoClearCacheChecked { get; private set; } = true;

        public event Action<string>? OpenFolderRequested;
        public event Action? ServerStartRequested;
        public event Action? ServerRestartRequested;
        public event Action<bool>? ExpoStartRequested;
        public event Action<bool>? ExpoRestartRequested;

        public LauncherView()
        {
            BackColor = Theme.BgMain;
            Dock = DockStyle.Fill;

            _webView.Dock = DockStyle.Fill;
            _webView.DefaultBackgroundColor = Theme.BgMain;
            Controls.Add(_webView);

            AppendLog("server", "SirinduzDeckServer başlatılmaya hazır.", "#f3f4f6");
            AppendLog("expo", "Expo geliştirme sunucusu hazır.", "#949cac");
        }

        public async Task PrewarmAsync(string serverProjectPath)
        {
            await EnsureWebViewAsync(serverProjectPath);
        }

        public async Task EnsureWebViewAsync(string serverProjectPath)
        {
            if (IsDisposed) return;
            if (InvokeRequired)
            {
                await (Task)Invoke(new Func<Task>(() => EnsureWebViewAsync(serverProjectPath)));
                return;
            }

            if (!string.IsNullOrWhiteSpace(serverProjectPath))
            {
                _serverDir = serverProjectPath;
            }

            if (_webReady && _webView.CoreWebView2 != null) return;

            string uiFolder = string.IsNullOrWhiteSpace(serverProjectPath)
                ? string.Empty
                : Path.Combine(serverProjectPath, "studio-ui");
            string entryFile = string.IsNullOrWhiteSpace(uiFolder)
                ? string.Empty
                : Path.Combine(uiFolder, "launcher.html");
            if (string.IsNullOrWhiteSpace(entryFile) || !File.Exists(entryFile))
            {
                AppendLog("server", "Başlatıcı arayüz dosyası bulunamadı: launcher.html", "#ef4444");
                return;
            }

            if (_initTask != null && !_initTask.IsCompleted)
            {
                await _initTask;
                return;
            }

            _initTask = InitWebViewInternalAsync(uiFolder);
            await _initTask;
        }

        private async Task InitWebViewInternalAsync(string uiFolder)
        {
            try
            {
                if (!IsHandleCreated) CreateControl();
                if (!_webView.IsHandleCreated) _webView.CreateControl();

                CoreWebView2Environment env = await SharedWebViewEnv.GetAsync();
                if (IsDisposed || _webView.IsDisposed) return;

                await _webView.EnsureCoreWebView2Async(env);
                if (IsDisposed || _webView.IsDisposed || _webView.CoreWebView2 == null) return;

                _webView.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
                _webView.CoreWebView2.Settings.AreDevToolsEnabled = true;
                _webView.CoreWebView2.Settings.IsStatusBarEnabled = false;

                _webView.CoreWebView2.SetVirtualHostNameToFolderMapping(
                    VirtualHost,
                    uiFolder,
                    CoreWebView2HostResourceAccessKind.Allow);

                _webView.CoreWebView2.WebMessageReceived += CoreWebView2_WebMessageReceived;
                _webView.CoreWebView2.NavigationStarting += (_, _) => _webReady = false;
                _webView.CoreWebView2.NavigationCompleted += (_, args) =>
                {
                    if (!args.IsSuccess)
                    {
                        AppendLog("server", $"Başlatıcı arayüzü yüklenemedi: {args.WebErrorStatus}", "#ef4444");
                    }
                };

                TaskCompletionSource<bool> navDone = new(TaskCreationOptions.RunContinuationsAsynchronously);
                void OnNav(object? s, CoreWebView2NavigationCompletedEventArgs a) => navDone.TrySetResult(a.IsSuccess);
                _webView.CoreWebView2.NavigationCompleted += OnNav;
                _webView.CoreWebView2.Navigate($"https://{VirtualHost}/launcher.html");
                await Task.WhenAny(navDone.Task, Task.Delay(10000));
                if (!IsDisposed && _webView.CoreWebView2 != null) _webView.CoreWebView2.NavigationCompleted -= OnNav;
            }
            catch (Exception ex)
            {
                _initTask = null;
                _webReady = false;
                AppendLog("server", $"Başlatıcı arayüzü başlatılamadı: {ex.Message}", "#ef4444");
            }
        }

        private void CoreWebView2_WebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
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
                    PushStateToWeb();
                    PushBulkLogs("server", _serverLogs);
                    PushBulkLogs("expo", _expoLogs);
                    PushServerQr();
                }
                else if (type == "action")
                {
                    string action = root.TryGetProperty("action", out JsonElement actProp)
                        ? actProp.GetString() ?? string.Empty
                        : string.Empty;

                    if (action == "serverToggle") ServerStartRequested?.Invoke();
                    else if (action == "serverRestart") ServerRestartRequested?.Invoke();
                    else if (action == "expoToggle")
                    {
                        ExpoClearCacheChecked = root.TryGetProperty("clearCache", out JsonElement c) && c.GetBoolean();
                        ExpoStartRequested?.Invoke(ExpoClearCacheChecked);
                    }
                    else if (action == "expoRestart")
                    {
                        ExpoClearCacheChecked = root.TryGetProperty("clearCache", out JsonElement c) && c.GetBoolean();
                        ExpoRestartRequested?.Invoke(ExpoClearCacheChecked);
                    }
                    else if (action == "openFolder")
                    {
                        string tab = root.TryGetProperty("tab", out JsonElement t) ? t.GetString() ?? "server" : "server";
                        OpenFolderRequested?.Invoke(tab);
                    }
                    else if (action == "clearLog")
                    {
                        string tab = root.TryGetProperty("tab", out JsonElement t) ? t.GetString() ?? "server" : "server";
                        ClearLog(tab, notifyWeb: false);
                    }
                    else if (action == "serverQrRefresh")
                    {
                        if (_serverState == ServiceState.Running) PushServerQr();
                    }
                    else if (action == "copyQr")
                    {
                        string url = root.TryGetProperty("url", out JsonElement u) ? u.GetString() ?? string.Empty : string.Empty;
                        if (!string.IsNullOrWhiteSpace(url)) Clipboard.SetText(url);
                    }
                }
            }
            catch (Exception ex)
            {
                AppendLog("server", $"Arayüz mesajı işlenemedi: {ex.Message}", "#ef4444");
            }
        }

        public void SetServerInfo(int port, string ip, string? serverDir = null)
        {
            _serverPort = port;
            _localIp = ip;
            if (!string.IsNullOrWhiteSpace(serverDir))
            {
                _serverDir = serverDir;
            }
            PushStateToWeb();
            PushServerQr();
        }

        public void SetServerState(ServiceState state)
        {
            _serverState = state;
            if (state == ServiceState.Stopped)
            {
                _stdoutToken = string.Empty;
                _stdoutTokenDir = string.Empty;
            }
            PushStateToWeb();
            PushServerQr();
            if (state == ServiceState.Running)
            {
                _ = Task.Delay(2000).ContinueWith(_ =>
                {
                    if (!IsDisposed && IsHandleCreated) BeginInvoke(new Action(PushServerQr));
                });
            }
        }

        public void SetExpoState(ServiceState state)
        {
            _expoState = state;
            if (state == ServiceState.Stopped)
            {
                _currentQrUrl = string.Empty;
                _qrBase64 = string.Empty;
            }
            PushStateToWeb();
        }

        public void SetDeveloperMode(bool enabled)
        {
            _developerMode = enabled;
            PushStateToWeb();
        }

        public void UpdateConnectionQr(string url)
        {
            if (string.IsNullOrWhiteSpace(url))
            {
                _currentQrUrl = string.Empty;
                _qrBase64 = string.Empty;
                PushStateToWeb();
                return;
            }

            _currentQrUrl = url;
            _qrBase64 = GenerateQrBase64(url);
            PushStateToWeb();
        }

        public void SwitchLogTab(string tab)
        {
            _activeTab = tab;
        }

        public void AppendLog(string tab, string message, Color color)
        {
            string hex = $"#{color.R:X2}{color.G:X2}{color.B:X2}";
            AppendLog(tab, message, hex);
        }

        private void AppendLog(string tab, string message, string colorHex)
        {
            string time = $"[{DateTime.Now:HH:mm:ss}] ";
            bool isServer = tab != "expo";
            var list = isServer ? _serverLogs : _expoLogs;
            list.Add((time, message, colorHex));
            if (list.Count > MaxLogLines) list.RemoveAt(0);

            if (_webReady)
            {
                PostToWeb(new
                {
                    type = "log",
                    tab = isServer ? "server" : "expo",
                    time,
                    message,
                    color = colorHex
                });
            }

            if (isServer && TryCaptureServerTokenFromLog(message))
            {
                PushServerQr();
            }
        }

        private bool TryCaptureServerTokenFromLog(string message)
        {
            if (string.IsNullOrWhiteSpace(message)) return false;
            bool updated = false;

            int tokenIdx = message.IndexOf("Sunucu tokenı", StringComparison.OrdinalIgnoreCase);
            if (tokenIdx < 0) tokenIdx = message.IndexOf("Sunucu tokeni", StringComparison.OrdinalIgnoreCase);
            if (tokenIdx >= 0)
            {
                int colonIdx = message.IndexOf(':', tokenIdx);
                if (colonIdx >= 0 && colonIdx + 1 < message.Length)
                {
                    string candidate = message.Substring(colonIdx + 1).Trim();
                    if (candidate.Length > 0 && !string.Equals(_stdoutToken, candidate, StringComparison.Ordinal))
                    {
                        _stdoutToken = candidate;
                        updated = true;
                    }
                }
            }

            int fileIdx = message.IndexOf("Token dosyası:", StringComparison.OrdinalIgnoreCase);
            int prefixLen = "Token dosyası:".Length;
            if (fileIdx < 0)
            {
                fileIdx = message.IndexOf("Token dosyasi:", StringComparison.OrdinalIgnoreCase);
                prefixLen = "Token dosyasi:".Length;
            }
            if (fileIdx >= 0)
            {
                string tokenPath = message.Substring(fileIdx + prefixLen).Trim().Trim('"', '\'');
                string? dir = Path.GetDirectoryName(tokenPath);
                if (!string.IsNullOrWhiteSpace(dir) && !string.Equals(_stdoutTokenDir, dir, StringComparison.OrdinalIgnoreCase))
                {
                    _stdoutTokenDir = dir;
                    updated = true;
                }
            }

            return updated;
        }

        private void ClearLog(string tab, bool notifyWeb)
        {
            if (tab == "expo") _expoLogs.Clear();
            else _serverLogs.Clear();

            if (notifyWeb && _webReady)
            {
                PostToWeb(new { type = "clearLog", tab });
            }
        }

        private static string ToStateString(ServiceState state) => state switch
        {
            ServiceState.Starting => "starting",
            ServiceState.Running => "running",
            _ => "stopped"
        };

        private void PushStateToWeb()
        {
            if (!_webReady) return;
            PostToWeb(new
            {
                type = "state",
                port = _serverPort,
                ip = _localIp,
                serverState = ToStateString(_serverState),
                expoState = ToStateString(_expoState),
                serverRunning = _serverState == ServiceState.Running,
                expoRunning = _expoState == ServiceState.Running,
                developerMode = _developerMode,
                qrUrl = _currentQrUrl,
                qrBase64 = _qrBase64
            });
        }

        private void PushServerQr()
        {
            if (!_webReady) return;
            string effectiveServerDir = !string.IsNullOrWhiteSpace(_stdoutTokenDir) ? _stdoutTokenDir : _serverDir;
            (bool ok, string payload, string message) = Services.StudioApiClient.BuildPairingPayload(_localIp, _serverPort, effectiveServerDir, _stdoutToken);
            string qr = string.Empty;
            if (ok)
            {
                try
                {
                    qr = GenerateQrBase64(payload);
                }
                catch
                {
                    ok = false;
                    payload = string.Empty;
                    message = "QR kodu oluşturulamadı.";
                }
            }
            PostToWeb(new
            {
                type = "serverQr",
                ok,
                payload,
                qrBase64 = qr,
                message
            });
        }

        private void PushBulkLogs(string tab, List<(string Time, string Message, string Color)> items)
        {
            if (!_webReady) return;
            PostToWeb(new
            {
                type = "bulkLogs",
                tab,
                items = items.Select(x => new { time = x.Time, message = x.Message, color = x.Color }).ToArray()
            });
        }

        private void PostToWeb(object payload)
        {
            if (_webView.CoreWebView2 == null || IsDisposed) return;
            string json = JsonSerializer.Serialize(payload, JsonOptions);
            _webView.CoreWebView2.PostWebMessageAsJson(json);
        }

        private static string GenerateQrBase64(string content)
        {
            using QRCodeGenerator generator = new();
            using QRCodeData data = generator.CreateQrCode(content, QRCodeGenerator.ECCLevel.Q);
            using PngByteQRCode qr = new(data);
            return Convert.ToBase64String(qr.GetGraphic(8));
        }
    }
}
