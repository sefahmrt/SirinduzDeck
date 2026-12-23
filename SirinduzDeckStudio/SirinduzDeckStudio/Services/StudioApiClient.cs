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

        public async Task<List<DeviceInfo>> GetDevicesAsync(int port)
        {
            try
            {
                string url = $"http://127.0.0.1:{port}/api/devices";
                DeviceListResponse? response = await _http.GetFromJsonAsync<DeviceListResponse>(url);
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
                using HttpResponseMessage res = await _http.GetAsync(url);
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
                using StringContent content = new(profileJson, Encoding.UTF8, "application/json");
                using HttpResponseMessage res = await _http.PutAsync(url, content);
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
                using HttpRequestMessage req = new(new HttpMethod(method.ToUpperInvariant()), url);
                if (!string.IsNullOrEmpty(jsonBody))
                {
                    req.Content = new StringContent(jsonBody, Encoding.UTF8, "application/json");
                }

                using HttpResponseMessage res = await _http.SendAsync(req);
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
