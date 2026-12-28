using System.Diagnostics;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Text;
using System.Text.RegularExpressions;

namespace SirinduzDeckStudio.Services
{
    public sealed class ProcessManager : IDisposable
    {
        private const int ExpoPort = 8081;
        private static readonly Regex AnsiRegex = new(@"\x1B(?:[@-Z\\-_]|\[[0-?]*[ -/]*[@-~]|\][^\x07]*\x07)", RegexOptions.Compiled);
        private static readonly Regex ExpoUrlRegex = new(@"exp://[^\s]+", RegexOptions.Compiled | RegexOptions.IgnoreCase);

        private readonly StudioApiClient _apiClient;
        private readonly bool _ownsApiClient;
        private Process? _serverProcess;
        private Process? _expoProcess;
        private int _serverPort = 3000;
        private int? _verifiedExternalServerPid;
        private bool? _lastServerRunning;
        private bool? _lastExpoRunning;
        private bool _lastServerPortConflict;
        private bool _lastExpoPortConflict;
        private readonly object _lock = new();

        public ProcessManager(StudioApiClient? apiClient = null)
        {
            if (apiClient != null)
            {
                _apiClient = apiClient;
                _ownsApiClient = false;
            }
            else
            {
                _apiClient = new StudioApiClient();
                _ownsApiClient = true;
            }
        }

        public event Action<string, string, bool>? LogReceived;
        public event Action<string, bool>? StatusChanged;
        public event Action<string>? ExpoUrlDetected;

        public bool IsServerRunning => IsAlive(_serverProcess) || _verifiedExternalServerPid.HasValue;
        public bool IsExpoRunning => IsAlive(_expoProcess);
        public bool HasServerPortConflict => _lastServerPortConflict;
        public bool HasExpoPortConflict => _lastExpoPortConflict;

        public static string GetLocalIpAddress()
        {
            try
            {
                foreach (NetworkInterface ni in NetworkInterface.GetAllNetworkInterfaces())
                {
                    if (ni.OperationalStatus != OperationalStatus.Up) continue;
                    if (ni.NetworkInterfaceType == NetworkInterfaceType.Loopback) continue;
                    string desc = ni.Description.ToLowerInvariant();
                    if (desc.Contains("virtual") || desc.Contains("vmware") || desc.Contains("vbox") || desc.Contains("hyper-v") || desc.Contains("hamachi")) continue;

                    foreach (UnicastIPAddressInformation ip in ni.GetIPProperties().UnicastAddresses)
                    {
                        if (ip.Address.AddressFamily == AddressFamily.InterNetwork && !IPAddress.IsLoopback(ip.Address))
                        {
                            return ip.Address.ToString();
                        }
                    }
                }
            }
            catch
            {
            }

            return "127.0.0.1";
        }

        public static bool IsPortListening(int port)
        {
            try
            {
                IPEndPoint[] listeners = IPGlobalProperties.GetIPGlobalProperties().GetActiveTcpListeners();
                for (int i = 0; i < listeners.Length; i++)
                {
                    if (listeners[i].Port == port) return true;
                }
            }
            catch
            {
            }

            return false;
        }

        public async Task SyncExternalStatesAsync(int serverPort, bool forceNotify = false)
        {
            _serverPort = serverPort;

            bool hadPrevServer = _lastServerRunning.HasValue;
            bool? prevServerRunning = _lastServerRunning;
            bool prevServerConflict = _lastServerPortConflict;

            bool serverManaged = IsAlive(_serverProcess);
            bool serverRunning;
            bool serverConflict = false;

            if (serverManaged)
            {
                serverRunning = true;
                _verifiedExternalServerPid = null;
            }
            else if (IsPortListening(_serverPort))
            {
                ServerIdentityResult identity = await _apiClient.VerifyServerIdentityAsync(_serverPort);
                if (IsAlive(_serverProcess))
                {
                    serverManaged = true;
                    serverRunning = true;
                    _verifiedExternalServerPid = null;
                }
                else if (identity.IsIdentityVerified && identity.Pid.HasValue)
                {
                    serverRunning = true;
                    int? prevPid = _verifiedExternalServerPid;
                    _verifiedExternalServerPid = identity.Pid.Value;
                    if (!hadPrevServer || prevServerRunning != true || prevPid != identity.Pid.Value)
                    {
                        LogReceived?.Invoke("server", $"Arka planda çalışan doğrulanmış SirinduzDeckServer algılandı (Port: {_serverPort}, PID: {identity.Pid.Value}).", false);
                    }
                }
                else
                {
                    serverRunning = false;
                    serverConflict = true;
                    _verifiedExternalServerPid = null;
                    if (!prevServerConflict || forceNotify)
                    {
                        string msg = identity.IsSirinduzServer
                            ? $"Port çakışması: {_serverPort} portundaki SirinduzDeckServer kimlik doğrulamasından geçemedi. Güvenlik nedeniyle bu süreç sonlandırılmayacak."
                            : $"Port çakışması: {_serverPort} portu doğrulanmamış başka bir süreç tarafından kullanılıyor. Güvenlik nedeniyle bu süreç sonlandırılmayacak.";
                        LogReceived?.Invoke("server", msg, true);
                    }
                }
            }
            else
            {
                serverRunning = false;
                _verifiedExternalServerPid = null;
                if (prevServerConflict)
                {
                    LogReceived?.Invoke("server", $"Port {_serverPort} tekrar kullanılabilir durumda.", false);
                }
                else if (hadPrevServer && prevServerRunning == true)
                {
                    LogReceived?.Invoke("server", "Harici sunucu kapandı.", false);
                }
            }

            _lastServerRunning = serverRunning;
            _lastServerPortConflict = serverConflict;

            if (forceNotify || prevServerRunning != serverRunning || prevServerConflict != serverConflict)
            {
                StatusChanged?.Invoke("server", serverRunning);
            }

            bool? prevExpoRunning = _lastExpoRunning;
            bool prevExpoConflict = _lastExpoPortConflict;

            bool expoManaged = IsAlive(_expoProcess);
            bool expoRunning;
            bool expoConflict = false;

            if (expoManaged)
            {
                expoRunning = true;
            }
            else if (IsPortListening(ExpoPort))
            {
                expoRunning = false;
                expoConflict = true;
                if (!prevExpoConflict || forceNotify)
                {
                    LogReceived?.Invoke("expo", $"Port çakışması: {ExpoPort} portu Studio tarafından başlatılmamış başka bir süreç tarafından kullanılıyor. Güvenlik nedeniyle bu süreç sonlandırılmayacak.", true);
                }
            }
            else
            {
                expoRunning = false;
                if (prevExpoConflict)
                {
                    LogReceived?.Invoke("expo", $"Port {ExpoPort} tekrar kullanılabilir durumda.", false);
                }
            }

            _lastExpoRunning = expoRunning;
            _lastExpoPortConflict = expoConflict;

            if (forceNotify || prevExpoRunning != expoRunning || prevExpoConflict != expoConflict)
            {
                StatusChanged?.Invoke("expo", expoRunning);
            }
        }

        public async Task<bool> StartServerAsync(string serverDir, int port)
        {
            _serverPort = port;
            if (IsAlive(_serverProcess))
            {
                LogReceived?.Invoke("server", $"Sunucu zaten çalışıyor (Port: {port}).", false);
                _lastServerRunning = true;
                _lastServerPortConflict = false;
                StatusChanged?.Invoke("server", true);
                return true;
            }

            if (IsPortListening(port))
            {
                ServerIdentityResult identity = await _apiClient.VerifyServerIdentityAsync(port);
                if (identity.IsIdentityVerified && identity.Pid.HasValue)
                {
                    _verifiedExternalServerPid = identity.Pid.Value;
                    _lastServerRunning = true;
                    _lastServerPortConflict = false;
                    LogReceived?.Invoke("server", $"SirinduzDeckServer zaten çalışıyor (Port: {port}, PID: {identity.Pid.Value}).", false);
                    StatusChanged?.Invoke("server", true);
                    return true;
                }

                _verifiedExternalServerPid = null;
                _lastServerRunning = false;
                _lastServerPortConflict = true;
                string conflictMsg = identity.IsSirinduzServer
                    ? $"Port çakışması: {port} portundaki SirinduzDeckServer kimlik doğrulamasından geçemedi. Başlatma iptal edildi."
                    : $"Port çakışması: {port} portu başka bir uygulama tarafından kullanılıyor (SirinduzDeckServer doğrulanamadı). Başka bir port seçin veya portu serbest bırakın.";
                LogReceived?.Invoke("server", conflictMsg, true);
                StatusChanged?.Invoke("server", false);
                return false;
            }

            if (string.IsNullOrWhiteSpace(serverDir) || !File.Exists(Path.Combine(serverDir, "server.js")))
            {
                LogReceived?.Invoke("server", "Hata: server.js bulunamadı. Ayarlar sekmesinden Sunucu Klasörünü seçin.", true);
                return false;
            }

            string bundledNode = Path.Combine(AppContext.BaseDirectory, "runtime", "node.exe");
            string nodeExe = File.Exists(bundledNode) ? bundledNode : "node";

            LogReceived?.Invoke("server", $"{Path.GetFileName(nodeExe)} server.js başlatılıyor (Port: {port})...", false);
            bool started = StartProcess("server", serverDir, nodeExe, "server.js", new Dictionary<string, string>
            {
                ["PORT"] = port.ToString()
            });
            if (started)
            {
                _verifiedExternalServerPid = null;
                _lastServerPortConflict = false;
            }
            return started;
        }

        public bool StartExpo(string mobileDir, bool clearCache)
        {
            if (IsAlive(_expoProcess))
            {
                LogReceived?.Invoke("expo", $"Expo zaten çalışıyor (Port: {ExpoPort}).", false);
                _lastExpoRunning = true;
                _lastExpoPortConflict = false;
                StatusChanged?.Invoke("expo", true);
                return true;
            }

            if (IsPortListening(ExpoPort))
            {
                _lastExpoRunning = false;
                _lastExpoPortConflict = true;
                LogReceived?.Invoke("expo", $"Port çakışması: {ExpoPort} portu başka bir süreç tarafından kullanılıyor. Güvenlik nedeniyle bu süreç sonlandırılmayacak; portu serbest bırakın.", true);
                StatusChanged?.Invoke("expo", false);
                return false;
            }

            if (string.IsNullOrWhiteSpace(mobileDir) || !File.Exists(Path.Combine(mobileDir, "package.json")))
            {
                LogReceived?.Invoke("expo", "Hata: package.json bulunamadı. Ayarlar sekmesinden Mobil Proje Klasörünü seçin.", true);
                return false;
            }

            string command = clearCache ? "npx expo start -c" : "npx expo start";
            LogReceived?.Invoke("expo", $"{command} başlatılıyor...", false);
            bool started = StartProcess("expo", mobileDir, "cmd.exe", $"/c chcp 65001 >nul && {command}", null);
            if (started)
            {
                _lastExpoPortConflict = false;
            }
            return started;
        }

        public async Task<bool> StopServerAsync()
        {
            bool hadManaged = StopManagedProcess("server");

            if (!IsPortListening(_serverPort))
            {
                _verifiedExternalServerPid = null;
                _lastServerRunning = false;
                _lastServerPortConflict = false;
                if (hadManaged)
                {
                    LogReceived?.Invoke("server", "Süreç durduruldu.", false);
                }
                StatusChanged?.Invoke("server", false);
                return true;
            }

            ServerIdentityResult identity = await _apiClient.VerifyServerIdentityAsync(_serverPort);
            if (!identity.IsIdentityVerified || !identity.Pid.HasValue)
            {
                _verifiedExternalServerPid = null;
                _lastServerRunning = false;
                _lastServerPortConflict = true;
                string msg = identity.IsSirinduzServer
                    ? $"Port çakışması: {_serverPort} portundaki SirinduzDeckServer kimlik doğrulamasından geçemediği için sonlandırılmadı."
                    : $"Port çakışması: {_serverPort} portundaki süreç SirinduzDeckServer olarak doğrulanamadığı için sonlandırılmadı.";
                LogReceived?.Invoke("server", msg, true);
                StatusChanged?.Invoke("server", false);
                return false;
            }

            KillProcessTree(identity.Pid.Value);
            for (int i = 0; i < 15 && IsPortListening(_serverPort); i++)
            {
                await Task.Delay(100);
            }

            bool stillListening = IsPortListening(_serverPort);
            _verifiedExternalServerPid = stillListening ? identity.Pid.Value : null;
            _lastServerRunning = stillListening;
            _lastServerPortConflict = false;

            LogReceived?.Invoke("server", stillListening ? "Süreç kapatılamadı." : "Süreç durduruldu.", stillListening);
            StatusChanged?.Invoke("server", stillListening);
            return !stillListening;
        }

        public bool StopExpo()
        {
            bool hadManaged = StopManagedProcess("expo");
            if (!hadManaged && IsPortListening(ExpoPort))
            {
                _lastExpoRunning = false;
                _lastExpoPortConflict = true;
                LogReceived?.Invoke("expo", $"Port çakışması: {ExpoPort} portundaki süreç Studio tarafından başlatılmadığı için sonlandırılmadı.", true);
                StatusChanged?.Invoke("expo", false);
                return false;
            }

            bool stillAlive = IsAlive(_expoProcess);
            bool portConflict = !stillAlive && IsPortListening(ExpoPort);
            _lastExpoRunning = stillAlive;
            _lastExpoPortConflict = portConflict;

            if (hadManaged)
            {
                LogReceived?.Invoke("expo", stillAlive ? "Süreç kapatılamadı." : "Süreç durduruldu.", stillAlive);
            }

            StatusChanged?.Invoke("expo", stillAlive);
            return !stillAlive && !portConflict;
        }

        public async Task RestartServerAsync(string serverDir, int port)
        {
            _serverPort = port;
            bool stopped = await StopServerAsync();
            if (!stopped) return;
            await Task.Delay(500);
            await StartServerAsync(serverDir, port);
        }

        public async Task RestartExpoAsync(string mobileDir, bool clearCache)
        {
            if (!StopExpo()) return;
            await Task.Delay(500);
            StartExpo(mobileDir, clearCache);
        }

        public void StopAll()
        {
            if (StopManagedProcess("server"))
            {
                _verifiedExternalServerPid = null;
                _lastServerRunning = false;
                StatusChanged?.Invoke("server", false);
            }

            if (StopManagedProcess("expo"))
            {
                _lastExpoRunning = false;
                StatusChanged?.Invoke("expo", false);
            }
        }

        private bool StartProcess(string key, string workingDir, string fileName, string arguments, Dictionary<string, string>? envVars)
        {
            ProcessStartInfo psi = new()
            {
                FileName = fileName,
                Arguments = arguments,
                WorkingDirectory = workingDir,
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                StandardOutputEncoding = Encoding.UTF8,
                StandardErrorEncoding = Encoding.UTF8
            };

            if (envVars != null)
            {
                foreach (var kv in envVars)
                {
                    psi.EnvironmentVariables[kv.Key] = kv.Value;
                }
            }

            Process proc = new()
            {
                StartInfo = psi,
                EnableRaisingEvents = true
            };

            proc.OutputDataReceived += (_, e) => HandleOutput(key, e.Data, false);
            proc.ErrorDataReceived += (_, e) => HandleOutput(key, e.Data, true);
            proc.Exited += (_, _) => HandleExit(key, proc);

            try
            {
                lock (_lock)
                {
                    if (!proc.Start()) return false;
                    if (key == "server")
                    {
                        _serverProcess = proc;
                        _lastServerRunning = true;
                    }
                    else
                    {
                        _expoProcess = proc;
                        _lastExpoRunning = true;
                    }
                }

                proc.BeginOutputReadLine();
                proc.BeginErrorReadLine();
                StatusChanged?.Invoke(key, true);
                return true;
            }
            catch (Exception ex)
            {
                LogReceived?.Invoke(key, $"Başlatma hatası: {ex.Message}", true);
                proc.Dispose();
                return false;
            }
        }

        private void HandleOutput(string key, string? rawLine, bool isError)
        {
            if (rawLine == null) return;
            string cleaned = AnsiRegex.Replace(rawLine, string.Empty).TrimEnd();
            if (string.IsNullOrWhiteSpace(cleaned)) return;

            if (key == "expo")
            {
                Match match = ExpoUrlRegex.Match(cleaned);
                if (match.Success)
                {
                    ExpoUrlDetected?.Invoke(match.Value);
                }

                if (IsAsciiQrLine(cleaned)) return;
            }

            LogReceived?.Invoke(key, cleaned, isError);
        }

        private void HandleExit(string key, Process exitedProc)
        {
            bool wasActive = false;
            lock (_lock)
            {
                if (key == "server" && ReferenceEquals(_serverProcess, exitedProc))
                {
                    _serverProcess = null;
                    wasActive = true;
                }
                else if (key == "expo" && ReferenceEquals(_expoProcess, exitedProc))
                {
                    _expoProcess = null;
                    wasActive = true;
                }
            }

            if (wasActive)
            {
                if (key == "server")
                {
                    _verifiedExternalServerPid = null;
                    _lastServerRunning = false;
                }
                else
                {
                    _lastExpoRunning = false;
                }

                LogReceived?.Invoke(key, "Süreç sonlandı.", false);
                StatusChanged?.Invoke(key, false);
                exitedProc.Dispose();
            }
        }

        private bool StopManagedProcess(string key)
        {
            Process? target;
            lock (_lock)
            {
                if (key == "server")
                {
                    target = _serverProcess;
                    _serverProcess = null;
                }
                else
                {
                    target = _expoProcess;
                    _expoProcess = null;
                }
            }

            if (target == null) return false;

            try
            {
                if (!target.HasExited)
                {
                    KillProcessTree(target.Id);
                    if (!target.WaitForExit(1500) && !target.HasExited)
                    {
                        target.Kill(entireProcessTree: true);
                        target.WaitForExit(1500);
                    }
                }
            }
            catch (InvalidOperationException)
            {
            }
            catch (Exception ex)
            {
                LogReceived?.Invoke(key, $"Durdurma uyarısı: {ex.Message}", true);
            }
            finally
            {
                target.Dispose();
            }

            return true;
        }

        private static void KillProcessTree(int pid)
        {
            try
            {
                using Process killer = new()
                {
                    StartInfo = new ProcessStartInfo
                    {
                        FileName = "taskkill.exe",
                        Arguments = $"/PID {pid} /T /F",
                        UseShellExecute = false,
                        CreateNoWindow = true,
                        RedirectStandardOutput = true,
                        RedirectStandardError = true
                    }
                };
                killer.Start();
                killer.WaitForExit(2000);
            }
            catch
            {
            }
        }

        private static bool IsAlive(Process? proc)
        {
            try
            {
                return proc != null && !proc.HasExited;
            }
            catch
            {
                return false;
            }
        }

        private static bool IsAsciiQrLine(string line)
        {
            int blockCount = 0;
            foreach (char c in line)
            {
                if (c is '█' or '▄' or '▀' or '░' or '▒' or '▓') blockCount++;
            }
            return blockCount >= 6;
        }

        public void Dispose()
        {
            StopAll();
            if (_ownsApiClient) _apiClient.Dispose();
        }
    }
}
