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

    public sealed class StudioApiClient : IDisposable
    {
        private readonly HttpClient _http = new()
        {
            Timeout = TimeSpan.FromSeconds(4)
        };

        private const string TokenHeader = "X-Sirinduz-Token";
        private const string EnvFileName = ".env";
        private const string TokenFileName = "sirinduzdeck-token.txt";
        private string _token = string.Empty;
        private bool _tokenResolved;

        private static string ReadDotEnvToken(string serverDir)
        {
            try
            {
                string envPath = Path.Combine(serverDir, EnvFileName);
                if (!File.Exists(envPath)) return string.Empty;
                string sirinduzToken = string.Empty;
                string fallbackToken = string.Empty;
                foreach (string rawLine in File.ReadLines(envPath))
                {
                    string line = rawLine.Trim();
                    if (line.Length == 0 || line.StartsWith('#')) continue;
                    int eqIdx = line.IndexOf('=');
                    if (eqIdx <= 0) continue;
                    string key = line.Substring(0, eqIdx).Trim();
                    if (key != "SIRINDUZ_TOKEN" && key != "TOKEN") continue;
                    string val = line.Substring(eqIdx + 1).Trim();
                    if (val.Length >= 2 && ((val[0] == '"' && val[^1] == '"') || (val[0] == '\'' && val[^1] == '\'')))
                    {
                        val = val.Substring(1, val.Length - 2).Trim();
                    }
                    if (val.Length == 0) continue;
                    if (key == "SIRINDUZ_TOKEN" && sirinduzToken.Length == 0) sirinduzToken = val;
                    else if (key == "TOKEN" && fallbackToken.Length == 0) fallbackToken = val;
                }
                return sirinduzToken.Length > 0 ? sirinduzToken : fallbackToken;
            }
            catch
            {
                return string.Empty;
            }
        }

        private static string ReadTokenFile()
        {
            try
            {
                string serverDir = AppConfig.Load().ServerProjectPath;
                if (string.IsNullOrWhiteSpace(serverDir)) return string.Empty;
                string fromEnv = ReadDotEnvToken(serverDir);
                if (fromEnv.Length > 0) return fromEnv;
                string path = Path.Combine(serverDir, TokenFileName);
                return File.Exists(path) ? File.ReadAllText(path).Trim() : string.Empty;
            }
            catch
            {
                return string.Empty;
            }
        }

        public static (bool Ok, string Payload, string Message) BuildPairingPayload(string lanIp, int port)
        {
            string token = (Environment.GetEnvironmentVariable("SIRINDUZ_TOKEN") ?? string.Empty).Trim();
            if (token.Length == 0) token = (Environment.GetEnvironmentVariable("TOKEN") ?? string.Empty).Trim();
            if (token.Length == 0) token = ReadTokenFile();
            if (token.Length == 0 || string.IsNullOrWhiteSpace(lanIp))
            {
                return (false, string.Empty, "QR kodu için önce sunucuyu başlatın.");
            }
            string payload = $"sirinduzdeck://pair?url=http://{lanIp}:{port}&token={Uri.EscapeDataString(token)}";
            return (true, payload, string.Empty);
        }

        private string ResolveToken()
        {
            if (_tokenResolved) return _token;
            string token = (Environment.GetEnvironmentVariable("SIRINDUZ_TOKEN") ?? string.Empty).Trim();
            if (token.Length == 0) token = (Environment.GetEnvironmentVariable("TOKEN") ?? string.Empty).Trim();
            if (token.Length == 0) token = ReadTokenFile();
            _token = token;
            _tokenResolved = true;
            return _token;
        }

        private async Task<HttpResponseMessage> SendWithTokenAsync(Func<HttpRequestMessage> factory)
        {
            HttpResponseMessage res = await SendOnceAsync(factory, ResolveToken());
            if (res.StatusCode != System.Net.HttpStatusCode.Unauthorized) return res;

            string fresh = ReadTokenFile();
            if (fresh.Length == 0 || fresh == _token) return res;

            _token = fresh;
            res.Dispose();
            return await SendOnceAsync(factory, _token);
        }

        private async Task<HttpResponseMessage> SendOnceAsync(Func<HttpRequestMessage> factory, string token)
        {
            HttpRequestMessage req = factory();
            try
            {
                if (token.Length > 0) req.Headers.TryAddWithoutValidation(TokenHeader, token);
                return await _http.SendAsync(req);
            }
            finally
            {
                req.Dispose();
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
