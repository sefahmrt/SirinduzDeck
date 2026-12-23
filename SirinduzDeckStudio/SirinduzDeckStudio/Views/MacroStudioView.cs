using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using SirinduzDeckStudio.Services;

namespace SirinduzDeckStudio.Views
{
    public partial class MacroStudioView : UserControl
    {
        private const string VirtualHost = "studio.local";
        private static readonly JsonSerializerOptions JsonOptions = new()
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        };

        public event Func<Task>? DevicesRefreshRequested;

        private WebView2? _webView;
        private Task? _initTask;
        private bool _webReady;
        private readonly ContextGate _gate = new();
        private string _mappedFolder = string.Empty;
        private StudioApiClient? _apiClient;
        private int _serverPort = 3000;
        private DeviceInfo? _activeDevice;

        public MacroStudioView()
        {
            InitializeComponent();
        }

        public async Task PrewarmAsync(StudioApiClient apiClient, string serverProjectPath, int serverPort, DeviceInfo? activeDevice)
        {
            _apiClient = apiClient;
            _serverPort = serverPort;
            _activeDevice = activeDevice;

            string uiFolder = string.IsNullOrWhiteSpace(serverProjectPath)
                ? string.Empty
                : Path.Combine(serverProjectPath, "studio-ui");
            string entryFile = string.IsNullOrWhiteSpace(uiFolder)
                ? string.Empty
                : Path.Combine(uiFolder, "macro-editor.html");

            if (string.IsNullOrWhiteSpace(entryFile) || !File.Exists(entryFile)) return;
            await EnsureWebViewAsync(uiFolder, showErrorPlaceholder: false);
        }

        public async Task LoadContextAsync(StudioApiClient apiClient, string serverProjectPath, int serverPort, DeviceInfo? activeDevice)
        {
            _apiClient = apiClient;
            _serverPort = serverPort;
            _activeDevice = activeDevice;

            string uiFolder = string.IsNullOrWhiteSpace(serverProjectPath)
                ? string.Empty
                : Path.Combine(serverProjectPath, "studio-ui");
            string entryFile = string.IsNullOrWhiteSpace(uiFolder)
                ? string.Empty
                : Path.Combine(uiFolder, "macro-editor.html");

            if (string.IsNullOrWhiteSpace(entryFile) || !File.Exists(entryFile))
            {
                ShowPlaceholder(
                    "Makro Stüdyosu Hazır Değil",
                    "SirinduzDeckServer/studio-ui/macro-editor.html bulunamadı. Blueprints arayüzünü oluşturduktan sonra sekmeyi tekrar açın.");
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
                    _webView.CoreWebView2.Navigate($"https://{VirtualHost}/macro-editor.html");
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

                _webView = new WebView2
                {
                    Dock = DockStyle.Fill,
                    DefaultBackgroundColor = Color.FromArgb(15, 17, 23)
                };

                Controls.Add(_webView);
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
                _webView.CoreWebView2.Navigate($"https://{VirtualHost}/macro-editor.html");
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
                else if (type == "pickFile")
                {
                    string requestId = root.TryGetProperty("requestId", out JsonElement reqProp)
                        ? reqProp.GetString() ?? string.Empty
                        : string.Empty;
                    string mode = root.TryGetProperty("mode", out JsonElement modeProp)
                        ? modeProp.GetString() ?? "exe"
                        : "exe";

                    BeginInvoke(() =>
                    {
                        if (IsDisposed) return;
                        PickedFileResult picked = NativeFileHelper.Pick(mode, FindForm());
                        PostToWeb(new
                        {
                            type = "pickedFile",
                            requestId,
                            canceled = picked.Canceled,
                            path = picked.Path,
                            name = picked.Name,
                            iconBase64 = picked.IconBase64
                        });
                    });
                }
                else if (type == "saveProfile")
                {
                    string requestId = root.TryGetProperty("requestId", out JsonElement reqProp)
                        ? reqProp.GetString() ?? string.Empty
                        : string.Empty;

                    if (_apiClient == null || _activeDevice == null || !_activeDevice.Online)
                    {
                        PostToWeb(new { type = "saveResult", requestId, ok = false, error = "Makroları kaydetmek için telefonun bağlı olması gerekir." });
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
                else if (type == "apiRequest")
                {
                    string requestId = root.TryGetProperty("requestId", out JsonElement reqProp)
                        ? reqProp.GetString() ?? string.Empty
                        : string.Empty;
                    string method = root.TryGetProperty("method", out JsonElement methodProp)
                        ? methodProp.GetString() ?? "POST"
                        : "POST";
                    string path = root.TryGetProperty("path", out JsonElement pathProp)
                        ? pathProp.GetString() ?? string.Empty
                        : string.Empty;
                    string? body = root.TryGetProperty("body", out JsonElement bodyProp) && bodyProp.ValueKind != JsonValueKind.Null && bodyProp.ValueKind != JsonValueKind.Undefined
                        ? bodyProp.GetRawText()
                        : null;

                    if (_apiClient == null || string.IsNullOrWhiteSpace(path))
                    {
                        PostToWeb(new { type = "apiResponse", requestId, ok = false, statusCode = 0, body = "Geçersiz istek." });
                        return;
                    }

                    var (ok, statusCode, resBody) = await _apiClient.SendRawAsync(_serverPort, method, path, body);
                    if (ok && !string.Equals(method, "GET", StringComparison.OrdinalIgnoreCase)) ContextGate.Invalidate();
                    PostToWeb(new { type = "apiResponse", requestId, ok, statusCode, body = resBody });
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
            pnlCard.Visible = false;
            if (_webView != null)
            {
                _webView.Visible = true;
                _webView.BringToFront();
            }
        }

        private void ShowPlaceholder(string title, string subtitle)
        {
            if (_webView != null) _webView.Visible = false;
            lblTitle.Text = title;
            lblSubtitle.Text = subtitle;
            pnlCard.Visible = true;
            pnlCard.BringToFront();
        }
    }
}
