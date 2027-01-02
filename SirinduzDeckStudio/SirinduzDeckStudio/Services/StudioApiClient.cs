using System.Net.Http.Json;
using System.Text;
using System.Text.Json.Serialization;

namespace SirinduzDeckStudio.Services
{
    public sealed class DeviceScreenInfo
    {
        [JsonPropertyName("width")]
        public int Width { get; set; }

        [JsonPropertyName("height")]
        public int Height { get; set; }

        [JsonPropertyName("scale")]
        public double Scale { get; set; }
    }

    public sealed class DeviceInfo
    {
        [JsonPropertyName("deviceId")]
        public string DeviceId { get; set; } = string.Empty;

        [JsonPropertyName("name")]
        public string Name { get; set; } = "Cihaz";

        [JsonPropertyName("platform")]
        public string Platform { get; set; } = string.Empty;

        [JsonPropertyName("screen")]
        public DeviceScreenInfo? Screen { get; set; }

        [JsonPropertyName("online")]
        public bool Online { get; set; }

        [JsonPropertyName("lastSeen")]
        public long LastSeen { get; set; }

        public override string ToString()
        {
            string dot = Online ? "●" : "○";
            return $"{dot} {Name}";
        }
    }

    public sealed class DeviceListResponse
    {
        [JsonPropertyName("devices")]
        public List<DeviceInfo> Devices { get; set; } = new();
    }

    public sealed class PcBatteryInfo
    {
        [JsonPropertyName("hasBattery")]
        public bool HasBattery { get; set; }

        [JsonPropertyName("level")]
        public double? Level { get; set; }

        [JsonPropertyName("charging")]
        public bool? Charging { get; set; }

        [JsonPropertyName("acConnected")]
        public bool? AcConnected { get; set; }

        [JsonPropertyName("powerSource")]
        public string? PowerSource { get; set; }

        [JsonPropertyName("status")]
        public string? Status { get; set; }

        [JsonPropertyName("remainingMinutes")]
        public double? RemainingMinutes { get; set; }
    }

    public sealed class BatteryDeviceInfo
    {
        [JsonPropertyName("id")]
        public string Id { get; set; } = string.Empty;

        [JsonPropertyName("name")]
        public string Name { get; set; } = string.Empty;

        [JsonPropertyName("category")]
        public string? Category { get; set; }

        [JsonPropertyName("connected")]
        public bool Connected { get; set; }

        [JsonPropertyName("level")]
        public double? Level { get; set; }

        [JsonPropertyName("status")]
        public string? Status { get; set; }
    }

    public sealed class BatteryStatusResponse
    {
        [JsonPropertyName("ok")]
        public bool Ok { get; set; }

        [JsonPropertyName("updatedAt")]
        public long? UpdatedAt { get; set; }

        [JsonPropertyName("lastKnownAt")]
        public long? LastKnownAt { get; set; }

        [JsonPropertyName("stale")]
        public bool Stale { get; set; }

        [JsonPropertyName("pc")]
        public PcBatteryInfo? Pc { get; set; }

        [JsonPropertyName("devices")]
        public List<BatteryDeviceInfo> Devices { get; set; } = new();
    }

    public sealed class ServerIdentityResult
    {
        public bool IsSirinduzServer { get; init; }
        public bool IsIdentityVerified { get; init; }
        public int? Pid { get; init; }
    }

    public sealed class StudioApiClient : IDisposable
    {
        private sealed class PingResponse
        {
            [JsonPropertyName("ok")]
            public bool Ok { get; set; }

            [JsonPropertyName("service")]
            public string? Service { get; set; }
        }

        private sealed class StudioIdentityResponse
        {
            [JsonPropertyName("ok")]
            public bool Ok { get; set; }

            [JsonPropertyName("service")]
            public string? Service { get; set; }

            [JsonPropertyName("pid")]
            public int Pid { get; set; }
        }

        private readonly HttpClient _http = new()
        {
            Timeout = TimeSpan.FromSeconds(4)
        };

        private const string ExpectedServiceName = "SirinduzDeckServer";
        private const string TokenHeader = "X-Sirinduz-Token";
        private const string EnvFileName = ".env";
        private const string TokenFileName = "sirinduzdeck-token.txt";
        private string _token = string.Empty;
        public string? ServerDir { get; set; }
        public int ServerPort { get; set; } = 3000;

        private static int ResolveFallbackPort()
        {
            try
            {
                int configured = AppConfig.Load().ServerPort;
                if (configured > 0) return configured;
            }
            catch
            {
            }
            return 3000;
        }

        private static string ReadDotEnvToken(string serverDir)
        {
            try
            {
                string envPath = Path.Combine(serverDir, EnvFileName);
                if (!File.Exists(envPath)) return string.Empty;
                foreach (string rawLine in File.ReadLines(envPath))
                {
                    string line = rawLine.Trim().TrimStart('\uFEFF');
                    if (line.Length == 0 || line.StartsWith('#')) continue;
                    int eqIdx = line.IndexOf('=');
                    if (eqIdx <= 0) continue;
                    string key = line.Substring(0, eqIdx).Trim();
                    if (key != "SIRINDUZ_TOKEN") continue;
                    string val = line.Substring(eqIdx + 1).Trim();
                    if (val.Length >= 2 && ((val[0] == '"' && val[^1] == '"') || (val[0] == '\'' && val[^1] == '\'')))
                    {
                        val = val.Substring(1, val.Length - 2).Trim();
                    }
                    if (val.Length > 0) return val;
                }
                return string.Empty;
            }
            catch
            {
                return string.Empty;
            }
        }

        private static string ReadTokenFromDirectory(string serverDir)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(serverDir) || !Directory.Exists(serverDir)) return string.Empty;
                string fromEnv = ReadDotEnvToken(serverDir);
                if (fromEnv.Length > 0) return fromEnv;
                string path = Path.Combine(serverDir, TokenFileName);
                if (!File.Exists(path)) return string.Empty;
                return File.ReadAllText(path).Trim().TrimStart('\uFEFF').Trim();
            }
            catch
            {
                return string.Empty;
            }
        }

        private static List<string> CollectCandidateServerDirs(string? preferredServerDir)
        {
            List<string> candidates = new();
            HashSet<string> seen = new(StringComparer.OrdinalIgnoreCase);

            void AddCandidate(string? dir)
            {
                if (string.IsNullOrWhiteSpace(dir)) return;
                try
                {
                    string full = Path.GetFullPath(dir.Trim());
                    if (Directory.Exists(full) && seen.Add(full))
                    {
                        candidates.Add(full);
                    }
                }
                catch
                {
                }
            }

            AddCandidate(preferredServerDir);

            try
            {
                AddCandidate(AppConfig.Load().ServerProjectPath);
            }
            catch
            {
            }

            try
            {
                DirectoryInfo? dir = new DirectoryInfo(AppContext.BaseDirectory);
                for (int i = 0; i < 10 && dir != null; i++, dir = dir.Parent)
                {
                    AddCandidate(Path.Combine(dir.FullName, "SirinduzDeckServer"));
                    AddCandidate(Path.Combine(dir.FullName, "server"));
                    AddCandidate(Path.Combine(dir.FullName, "SirinduzDeck", "SirinduzDeckServer"));
                }
            }
            catch
            {
            }

            return candidates;
        }

        public static string ResolveFreshToken(string? serverDir = null, string? fallbackToken = null)
        {
            string envToken = (Environment.GetEnvironmentVariable("SIRINDUZ_TOKEN") ?? string.Empty).Trim();
            if (envToken.Length > 0) return envToken;

            foreach (string candidateDir in CollectCandidateServerDirs(serverDir))
            {
                string found = ReadTokenFromDirectory(candidateDir);
                if (found.Length > 0) return found;
            }

            return (fallbackToken ?? string.Empty).Trim();
        }

        public static (bool Ok, string Payload, string Message) BuildPairingPayload(string lanIp, int port, string? serverDir = null, string? fallbackToken = null)
        {
            string token = ResolveFreshToken(serverDir, fallbackToken);
            string ip = (lanIp ?? string.Empty).Trim();
            if (token.Length == 0 || ip.Length == 0 || port <= 0)
            {
                return (false, string.Empty, "QR kodu için önce sunucuyu başlatın.");
            }
            string payload = $"sirinduzdeck://pair?url=http://{ip}:{port}&token={Uri.EscapeDataString(token)}";
            return (true, payload, string.Empty);
        }

        private string ResolveToken()
        {
            if (_token.Length > 0) return _token;
            string token = ResolveFreshToken(ServerDir);
            if (token.Length > 0) _token = token;
            return token;
        }

        private async Task<HttpResponseMessage> SendWithTokenAsync(Func<HttpRequestMessage> factory, CancellationToken cancellationToken = default)
        {
            HttpResponseMessage res = await SendOnceAsync(factory, ResolveToken(), cancellationToken);
            if (res.StatusCode != System.Net.HttpStatusCode.Unauthorized) return res;

            string fresh = ResolveFreshToken(ServerDir);
            if (fresh.Length == 0 || fresh == _token) return res;

            _token = fresh;
            res.Dispose();
            return await SendOnceAsync(factory, _token, cancellationToken);
        }

        private async Task<HttpResponseMessage> SendOnceAsync(Func<HttpRequestMessage> factory, string token, CancellationToken cancellationToken = default)
        {
            HttpRequestMessage req = factory();
            try
            {
                if (token.Length > 0) req.Headers.TryAddWithoutValidation(TokenHeader, token);
                return await _http.SendAsync(req, cancellationToken);
            }
            finally
            {
                req.Dispose();
            }
        }

        public async Task<ServerIdentityResult> VerifyServerIdentityAsync(int port, CancellationToken cancellationToken = default)
        {
            if (port <= 0)
            {
                return new ServerIdentityResult { IsSirinduzServer = false, IsIdentityVerified = false, Pid = null };
            }

            using CancellationTokenSource cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            cts.CancelAfter(TimeSpan.FromMilliseconds(1500));

            try
            {
                string pingUrl = $"http://127.0.0.1:{port}/ping";
                using HttpResponseMessage pingRes = await _http.GetAsync(pingUrl, cts.Token);
                if (!pingRes.IsSuccessStatusCode)
                {
                    return new ServerIdentityResult { IsSirinduzServer = false, IsIdentityVerified = false, Pid = null };
                }

                PingResponse? ping = await pingRes.Content.ReadFromJsonAsync<PingResponse>(cancellationToken: cts.Token);
                if (ping == null || !ping.Ok || !string.Equals(ping.Service, ExpectedServiceName, StringComparison.Ordinal))
                {
                    return new ServerIdentityResult { IsSirinduzServer = false, IsIdentityVerified = false, Pid = null };
                }
            }
            catch
            {
                return new ServerIdentityResult { IsSirinduzServer = false, IsIdentityVerified = false, Pid = null };
            }

            try
            {
                string identityUrl = $"http://127.0.0.1:{port}/studio/identity";
                using HttpResponseMessage idRes = await SendWithTokenAsync(
                    () => new HttpRequestMessage(HttpMethod.Get, identityUrl),
                    cts.Token);
                if (!idRes.IsSuccessStatusCode)
                {
                    return new ServerIdentityResult { IsSirinduzServer = true, IsIdentityVerified = false, Pid = null };
                }

                StudioIdentityResponse? identity = await idRes.Content.ReadFromJsonAsync<StudioIdentityResponse>(cancellationToken: cts.Token);
                if (identity != null &&
                    identity.Ok &&
                    string.Equals(identity.Service, ExpectedServiceName, StringComparison.Ordinal) &&
                    identity.Pid > 0)
                {
                    return new ServerIdentityResult
                    {
                        IsSirinduzServer = true,
                        IsIdentityVerified = true,
                        Pid = identity.Pid
                    };
                }

                return new ServerIdentityResult { IsSirinduzServer = true, IsIdentityVerified = false, Pid = null };
            }
            catch
            {
                return new ServerIdentityResult { IsSirinduzServer = true, IsIdentityVerified = false, Pid = null };
            }
        }

        public Task<BatteryStatusResponse?> GetBatteryAsync(bool forceRefresh = false, CancellationToken ct = default)
        {
            int port = ServerPort > 0 ? ServerPort : ResolveFallbackPort();
            return GetBatteryAsync(port, forceRefresh, ct);
        }

        public async Task<BatteryStatusResponse?> GetBatteryAsync(int port, bool forceRefresh = false, CancellationToken ct = default)
        {
            if (port <= 0) return null;

            try
            {
                string path = forceRefresh ? "/battery?refresh=1" : "/battery";
                string url = $"http://127.0.0.1:{port}{path}";
                using HttpResponseMessage res = await SendWithTokenAsync(
                    () => new HttpRequestMessage(HttpMethod.Get, url),
                    ct);
                if (!res.IsSuccessStatusCode) return null;
                BatteryStatusResponse? payload = await res.Content.ReadFromJsonAsync<BatteryStatusResponse>(cancellationToken: ct);
                if (payload == null) return null;
                payload.Devices ??= new List<BatteryDeviceInfo>();
                return payload;
            }
            catch
            {
                return null;
            }
        }

        public async Task<List<DeviceInfo>> GetDevicesAsync(int port)
        {
            try
            {
                string url = $"http://127.0.0.1:{port}/api/devices";
                using HttpResponseMessage res = await SendWithTokenAsync(() => new HttpRequestMessage(HttpMethod.Get, url));
                res.EnsureSuccessStatusCode();
                DeviceListResponse? response = await res.Content.ReadFromJsonAsync<DeviceListResponse>();
                return response?.Devices ?? new List<DeviceInfo>();
            }
            catch
            {
                return new List<DeviceInfo>();
            }
        }

        public async Task<string?> GetProfileJsonAsync(int port, string deviceId)
        {
            try
            {
                string url = $"http://127.0.0.1:{port}/api/devices/{Uri.EscapeDataString(deviceId)}/profile";
                using HttpResponseMessage res = await SendWithTokenAsync(() => new HttpRequestMessage(HttpMethod.Get, url));
                if (!res.IsSuccessStatusCode) return null;
                return await res.Content.ReadAsStringAsync();
            }
            catch
            {
                return null;
            }
        }

        public async Task<bool> SaveProfileJsonAsync(int port, string deviceId, string profileJson)
        {
            try
            {
                string url = $"http://127.0.0.1:{port}/api/devices/{Uri.EscapeDataString(deviceId)}/profile";
                using HttpResponseMessage res = await SendWithTokenAsync(() => new HttpRequestMessage(HttpMethod.Put, url)
                {
                    Content = new StringContent(profileJson, Encoding.UTF8, "application/json")
                });
                return res.IsSuccessStatusCode;
            }
            catch
            {
                return false;
            }
        }

        public void Dispose()
        {
            _http.Dispose();
        }

        public async Task<(bool Ok, int StatusCode, string Body)> SendRawAsync(int port, string method, string path, string? jsonBody)
        {
            try
            {
                string normalizedPath = path.StartsWith('/') ? path : "/" + path;
                string url = $"http://127.0.0.1:{port}{normalizedPath}";
                using HttpResponseMessage res = await SendWithTokenAsync(() =>
                {
                    HttpRequestMessage req = new(new HttpMethod(method.ToUpperInvariant()), url);
                    if (!string.IsNullOrEmpty(jsonBody))
                    {
                        req.Content = new StringContent(jsonBody, Encoding.UTF8, "application/json");
                    }
                    return req;
                });
                string body = await res.Content.ReadAsStringAsync();
                return (res.IsSuccessStatusCode, (int)res.StatusCode, body);
            }
            catch (Exception ex)
            {
                return (false, 0, ex.Message);
            }
        }
    }
}
