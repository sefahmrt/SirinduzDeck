using System.Diagnostics;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace SirinduzDeckStudio.Services
{
    public enum ServiceState
    {
        Stopped,
        Starting,
        Running
    }

    public sealed class ProcessManager : IDisposable
    {
        private const int DefaultExpoPort = 8081;
        private const string ExpectedServiceName = "SirinduzDeckServer";
        private static readonly Regex AnsiRegex = new(@"\x1B(?:[@-Z\\-_]|\[[0-?]*[ -/]*[@-~]|\][^\x07]*\x07)", RegexOptions.Compiled);
        private static readonly Regex ExpoUrlRegex = new(@"exp://[^\s]+", RegexOptions.Compiled | RegexOptions.IgnoreCase);
        private static readonly Regex ExpoUrlPortRegex = new(@"exp://[^\s:]+:(\d+)", RegexOptions.Compiled | RegexOptions.IgnoreCase);
        private static readonly Regex WaitingPortRegex = new(@"Waiting\s+on\s+https?://[^\s:]+:(\d+)", RegexOptions.Compiled | RegexOptions.IgnoreCase);

        private readonly StudioApiClient _apiClient;
        private readonly bool _ownsApiClient;
        private readonly HttpClient _probeHttp = new();
        private Process? _serverProcess;
        private Process? _expoProcess;
        private int _serverPort = 3000;
        private volatile int _activeExpoPort = DefaultExpoPort;
        private volatile bool _expoLogsReadySeen;
        private int? _verifiedExternalServerPid;
        private bool _externalExpoDetected;
        private ServiceState _serverState = ServiceState.Stopped;
        private ServiceState _expoState = ServiceState.Stopped;
        private ServiceState? _lastNotifiedServerState;
        private ServiceState? _lastNotifiedExpoState;
        private bool _lastServerPortConflict;
        private bool _lastExpoPortConflict;
        private volatile bool _stoppingExpo;
        private long _serverGeneration;
        private long _expoGeneration;
        private CancellationTokenSource? _serverProbeCts;
        private CancellationTokenSource? _expoProbeCts;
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
        public event Action<string, ServiceState>? StatusChanged;
        public event Action<string>? ExpoUrlDetected;

        public ServiceState ServerState
        {
            get { lock (_lock) return _serverState; }
        }

        public ServiceState ExpoState
        {
            get { lock (_lock) return _expoState; }
        }

        public int ActiveExpoPort => _activeExpoPort;
        public bool IsServerRunning => ServerState == ServiceState.Running;
        public bool IsExpoRunning => ExpoState == ServiceState.Running;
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

            bool hadPrevServer = _lastNotifiedServerState.HasValue;
            ServiceState? prevServerState = _lastNotifiedServerState;
            bool prevServerConflict = _lastServerPortConflict;

            bool serverManaged = IsAlive(_serverProcess);
            ServiceState serverState;
            bool serverConflict = false;

            if (serverManaged)
            {
                lock (_lock)
                {
                    serverState = _serverState == ServiceState.Stopped ? ServiceState.Starting : _serverState;
                }
                _verifiedExternalServerPid = null;
            }
            else if (IsPortListening(_serverPort))
            {
                ServerIdentityResult identity = await _apiClient.VerifyServerIdentityAsync(_serverPort);
                if (IsAlive(_serverProcess))
                {
                    lock (_lock)
                    {
                        serverState = _serverState == ServiceState.Stopped ? ServiceState.Starting : _serverState;
                    }
                    _verifiedExternalServerPid = null;
                }
                else if (identity.IsIdentityVerified && identity.Pid.HasValue)
                {
                    serverState = ServiceState.Running;
                    int? prevPid = _verifiedExternalServerPid;
                    _verifiedExternalServerPid = identity.Pid.Value;
                    if (!hadPrevServer || prevServerState != ServiceState.Running || prevPid != identity.Pid.Value)
                    {
                        LogReceived?.Invoke("server", $"Arka planda çalışan doğrulanmış SirinduzDeckServer algılandı (Port: {_serverPort}, PID: {identity.Pid.Value}).", false);
                    }
                }
                else
                {
                    serverState = ServiceState.Stopped;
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
                serverState = ServiceState.Stopped;
                _verifiedExternalServerPid = null;
                if (prevServerConflict)
                {
                    LogReceived?.Invoke("server", $"Port {_serverPort} tekrar kullanılabilir durumda.", false);
                }
                else if (hadPrevServer && prevServerState == ServiceState.Running)
                {
                    LogReceived?.Invoke("server", "Harici sunucu kapandı.", false);
                }
            }

            lock (_lock)
            {
                if (!IsAlive(_serverProcess))
                {
                    _serverState = serverState;
                }
                else
                {
                    serverState = _serverState;
                }
            }

            _lastNotifiedServerState = serverState;
            _lastServerPortConflict = serverConflict;

            if (forceNotify || prevServerState != serverState || prevServerConflict != serverConflict)
            {
                StatusChanged?.Invoke("server", serverState);
            }

            if (_stoppingExpo)
            {
                return;
            }

            ServiceState? prevExpoState = _lastNotifiedExpoState;
            bool prevExpoConflict = _lastExpoPortConflict;
            int expoPort = _activeExpoPort;

            bool expoManaged = IsAlive(_expoProcess);
            ServiceState expoState;
            bool expoConflict = false;

            if (expoManaged)
            {
                lock (_lock)
                {
                    expoState = _expoState == ServiceState.Stopped ? ServiceState.Starting : _expoState;
                }
                _externalExpoDetected = false;
            }
            else if (IsPortListening(expoPort))
            {
                bool metroReady = await ProbeMetroStatusAsync(expoPort, allowListeningFallback: false, CancellationToken.None);
                if (IsAlive(_expoProcess))
                {
                    lock (_lock)
                    {
                        expoState = _expoState == ServiceState.Stopped ? ServiceState.Starting : _expoState;
                    }
                    _externalExpoDetected = false;
                }
                else if (metroReady)
                {
                    expoState = ServiceState.Running;
                    bool wasExternal = _externalExpoDetected;
                    _externalExpoDetected = true;
                    if (!wasExternal || prevExpoState != ServiceState.Running)
                    {
                        LogReceived?.Invoke("expo", $"Arka planda çalışan Expo/Metro sunucusu algılandı (Port: {expoPort}).", false);
                    }
                }
                else
                {
                    expoState = ServiceState.Stopped;
                    expoConflict = true;
                    _externalExpoDetected = false;
                    if (!prevExpoConflict || forceNotify)
                    {
                        LogReceived?.Invoke("expo", $"Port çakışması: {expoPort} portu Studio tarafından başlatılmamış başka bir süreç tarafından kullanılıyor. Güvenlik nedeniyle bu süreç sonlandırılmayacak.", true);
                    }
                }
            }
            else
            {
                expoState = ServiceState.Stopped;
                if (prevExpoConflict)
                {
                    LogReceived?.Invoke("expo", $"Port {expoPort} tekrar kullanılabilir durumda.", false);
                }
                else if (_externalExpoDetected)
                {
                    LogReceived?.Invoke("expo", "Harici Expo sunucusu kapandı.", false);
                }
                _externalExpoDetected = false;
            }

            lock (_lock)
            {
                if (!IsAlive(_expoProcess))
                {
                    _expoState = expoState;
                }
                else
                {
                    expoState = _expoState;
                }
            }

            _lastNotifiedExpoState = expoState;
            _lastExpoPortConflict = expoConflict;

            if (forceNotify || prevExpoState != expoState || prevExpoConflict != expoConflict)
            {
                StatusChanged?.Invoke("expo", expoState);
            }
        }

        public async Task<bool> StartServerAsync(string serverDir, int port)
        {
            _serverPort = port;
            if (IsAlive(_serverProcess))
            {
                ServiceState current = ServerState;
                LogReceived?.Invoke("server", current == ServiceState.Starting
                    ? $"Sunucu zaten başlatılıyor (Port: {port})."
                    : $"Sunucu zaten çalışıyor (Port: {port}).", false);
                _lastNotifiedServerState = current;
                _lastServerPortConflict = false;
                StatusChanged?.Invoke("server", current);
                return true;
            }

            if (IsPortListening(port))
            {
                ServerIdentityResult identity = await _apiClient.VerifyServerIdentityAsync(port);
                if (identity.IsIdentityVerified && identity.Pid.HasValue)
                {
                    _verifiedExternalServerPid = identity.Pid.Value;
                    lock (_lock) _serverState = ServiceState.Running;
                    _lastNotifiedServerState = ServiceState.Running;
                    _lastServerPortConflict = false;
                    LogReceived?.Invoke("server", $"SirinduzDeckServer zaten çalışıyor (Port: {port}, PID: {identity.Pid.Value}).", false);
                    StatusChanged?.Invoke("server", ServiceState.Running);
                    return true;
                }

                _verifiedExternalServerPid = null;
                lock (_lock) _serverState = ServiceState.Stopped;
                _lastNotifiedServerState = ServiceState.Stopped;
                _lastServerPortConflict = true;
                string conflictMsg = identity.IsSirinduzServer
                    ? $"Port çakışması: {port} portundaki SirinduzDeckServer kimlik doğrulamasından geçemedi. Başlatma iptal edildi."
                    : $"Port çakışması: {port} portu başka bir uygulama tarafından kullanılıyor (SirinduzDeckServer doğrulanamadı). Başka bir port seçin veya portu serbest bırakın.";
                LogReceived?.Invoke("server", conflictMsg, true);
                StatusChanged?.Invoke("server", ServiceState.Stopped);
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

        public async Task<bool> StartExpoAsync(string mobileDir, bool clearCache)
        {
            if (IsAlive(_expoProcess))
            {
                ServiceState current = ExpoState;
                LogReceived?.Invoke("expo", current == ServiceState.Starting
                    ? $"Expo zaten başlatılıyor (Port: {_activeExpoPort})."
                    : $"Expo zaten çalışıyor (Port: {_activeExpoPort}).", false);
                _lastNotifiedExpoState = current;
                _lastExpoPortConflict = false;
                StatusChanged?.Invoke("expo", current);
                return true;
            }

            if (IsPortListening(DefaultExpoPort))
            {
                bool metroReady = await ProbeMetroStatusAsync(DefaultExpoPort, allowListeningFallback: false, CancellationToken.None);
                if (metroReady)
                {
                    _activeExpoPort = DefaultExpoPort;
                    _externalExpoDetected = true;
                    lock (_lock) _expoState = ServiceState.Running;
                    _lastNotifiedExpoState = ServiceState.Running;
                    _lastExpoPortConflict = false;
                    LogReceived?.Invoke("expo", $"Expo/Metro zaten çalışıyor (Port: {DefaultExpoPort}).", false);
                    StatusChanged?.Invoke("expo", ServiceState.Running);
                    return true;
                }

                lock (_lock) _expoState = ServiceState.Stopped;
                _lastNotifiedExpoState = ServiceState.Stopped;
                _lastExpoPortConflict = true;
                LogReceived?.Invoke("expo", $"Port çakışması: {DefaultExpoPort} portu başka bir süreç tarafından kullanılıyor. Güvenlik nedeniyle bu süreç sonlandırılmayacak; portu serbest bırakın.", true);
                StatusChanged?.Invoke("expo", ServiceState.Stopped);
                return false;
            }

            if (string.IsNullOrWhiteSpace(mobileDir) || !File.Exists(Path.Combine(mobileDir, "package.json")))
            {
                LogReceived?.Invoke("expo", "Hata: package.json bulunamadı. Ayarlar sekmesinden Mobil Proje Klasörünü seçin.", true);
                return false;
            }

            _activeExpoPort = DefaultExpoPort;
            _expoLogsReadySeen = false;
            _externalExpoDetected = false;

            string command = clearCache ? "npx expo start -c" : "npx expo start";
            LogReceived?.Invoke("expo", $"{command} başlatılıyor...", false);
            bool started = StartProcess("expo", mobileDir, "cmd.exe", $"/c chcp 65001 >nul && {command}", null);
            if (started)
            {
                _lastExpoPortConflict = false;
            }
            return started;
        }

        public bool StartExpo(string mobileDir, bool clearCache)
        {
            return StartExpoAsync(mobileDir, clearCache).GetAwaiter().GetResult();
        }

        public async Task<bool> StopServerAsync()
        {
            CancelServerProbe();
            bool hadManaged = StopManagedProcess("server");

            if (!IsPortListening(_serverPort))
            {
                _verifiedExternalServerPid = null;
                lock (_lock) _serverState = ServiceState.Stopped;
                _lastNotifiedServerState = ServiceState.Stopped;
                _lastServerPortConflict = false;
                if (hadManaged)
                {
                    LogReceived?.Invoke("server", "Süreç durduruldu.", false);
                }
                StatusChanged?.Invoke("server", ServiceState.Stopped);
                return true;
            }

            ServerIdentityResult identity = await _apiClient.VerifyServerIdentityAsync(_serverPort);
            if (!identity.IsIdentityVerified || !identity.Pid.HasValue)
            {
                _verifiedExternalServerPid = null;
                lock (_lock) _serverState = ServiceState.Stopped;
                _lastNotifiedServerState = ServiceState.Stopped;
                _lastServerPortConflict = true;
                string msg = identity.IsSirinduzServer
                    ? $"Port çakışması: {_serverPort} portundaki SirinduzDeckServer kimlik doğrulamasından geçemediği için sonlandırılmadı."
                    : $"Port çakışması: {_serverPort} portundaki süreç SirinduzDeckServer olarak doğrulanamadığı için sonlandırılmadı.";
                LogReceived?.Invoke("server", msg, true);
                StatusChanged?.Invoke("server", ServiceState.Stopped);
                return false;
            }

            KillProcessTree(identity.Pid.Value);
            for (int i = 0; i < 15 && IsPortListening(_serverPort); i++)
            {
                await Task.Delay(100);
            }

            bool stillListening = IsPortListening(_serverPort);
            ServiceState nextState = stillListening ? ServiceState.Running : ServiceState.Stopped;
            _verifiedExternalServerPid = stillListening ? identity.Pid.Value : null;
            lock (_lock) _serverState = nextState;
            _lastNotifiedServerState = nextState;
            _lastServerPortConflict = false;

            LogReceived?.Invoke("server", stillListening ? "Süreç kapatılamadı." : "Süreç durduruldu.", stillListening);
            StatusChanged?.Invoke("server", nextState);
            return !stillListening;
        }

        public async Task<bool> StopExpoAsync()
        {
            if (_stoppingExpo) return false;
            _stoppingExpo = true;
            try
            {
                CancelExpoProbe();
                int expoPort = _activeExpoPort;
                Process? target;
                lock (_lock)
                {
                    target = _expoProcess;
                    _expoProcess = null;
                }

                if (target == null)
                {
                    if (IsPortListening(expoPort))
                    {
                        bool metroReady = await ProbeMetroStatusAsync(expoPort, allowListeningFallback: false, CancellationToken.None);
                        if (metroReady)
                        {
                            _externalExpoDetected = true;
                            lock (_lock) _expoState = ServiceState.Running;
                            _lastNotifiedExpoState = ServiceState.Running;
                            _lastExpoPortConflict = false;
                            LogReceived?.Invoke("expo", $"Port {expoPort} üzerindeki harici Expo/Metro süreci Studio tarafından başlatılmadığı için sonlandırılmadı.", true);
                            StatusChanged?.Invoke("expo", ServiceState.Running);
                            return false;
                        }

                        _externalExpoDetected = false;
                        lock (_lock) _expoState = ServiceState.Stopped;
                        _lastNotifiedExpoState = ServiceState.Stopped;
                        _lastExpoPortConflict = true;
                        LogReceived?.Invoke("expo", $"Port çakışması: {expoPort} portundaki süreç Studio tarafından başlatılmadığı için sonlandırılmadı.", true);
                        StatusChanged?.Invoke("expo", ServiceState.Stopped);
                        return false;
                    }

                    _externalExpoDetected = false;
                    lock (_lock) _expoState = ServiceState.Stopped;
                    _lastNotifiedExpoState = ServiceState.Stopped;
                    _lastExpoPortConflict = false;
                    StatusChanged?.Invoke("expo", ServiceState.Stopped);
                    return true;
                }

                int? targetPid = null;
                try
                {
                    targetPid = target.Id;
                }
                catch (InvalidOperationException)
                {
                }
                catch (ArgumentException)
                {
                }

                try
                {
                    if (!target.HasExited)
                    {
                        if (targetPid.HasValue)
                        {
                            int pid = targetPid.Value;
                            await Task.Run(() => KillProcessTree(pid));
                        }

                        if (!target.HasExited)
                        {
                            try
                            {
                                target.Kill(entireProcessTree: true);
                            }
                            catch (InvalidOperationException)
                            {
                            }
                            catch (ArgumentException)
                            {
                            }
                        }
                    }
                }
                catch (InvalidOperationException)
                {
                }
                catch (ArgumentException)
                {
                }
                catch (Exception ex)
                {
                    LogReceived?.Invoke("expo", $"Durdurma uyarısı: {ex.Message}", true);
                }
                finally
                {
                    target.Dispose();
                }

                const int pollIntervalMs = 150;
                const int maxWaitMs = 3500;
                int elapsedMs = 0;

                while (elapsedMs < maxWaitMs)
                {
                    bool pidAlive = targetPid.HasValue && IsPidAlive(targetPid.Value);
                    bool portListening = IsPortListening(expoPort);
                    if (!pidAlive && !portListening) break;
                    await Task.Delay(pollIntervalMs);
                    elapsedMs += pollIntervalMs;
                }

                bool stillPidAlive = targetPid.HasValue && IsPidAlive(targetPid.Value);
                bool stillListening = IsPortListening(expoPort);
                bool failed = stillPidAlive || stillListening;

                ServiceState nextState = stillPidAlive ? ServiceState.Running : ServiceState.Stopped;
                lock (_lock) _expoState = nextState;
                _lastNotifiedExpoState = nextState;
                _lastExpoPortConflict = !stillPidAlive && stillListening;
                _expoLogsReadySeen = false;
                if (!stillListening)
                {
                    _activeExpoPort = DefaultExpoPort;
                    _externalExpoDetected = false;
                }

                LogReceived?.Invoke("expo", failed ? "Süreç kapatılamadı." : "Süreç durduruldu.", failed);
                StatusChanged?.Invoke("expo", nextState);
                return !failed;
            }
            finally
            {
                _stoppingExpo = false;
            }
        }

        public bool StopExpo()
        {
            return StopExpoAsync().GetAwaiter().GetResult();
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
            if (!await StopExpoAsync()) return;
            await Task.Delay(500);
            await StartExpoAsync(mobileDir, clearCache);
        }

        public void StopAll()
        {
            CancelServerProbe();
            if (StopManagedProcess("server"))
            {
                _verifiedExternalServerPid = null;
                lock (_lock) _serverState = ServiceState.Stopped;
                _lastNotifiedServerState = ServiceState.Stopped;
                StatusChanged?.Invoke("server", ServiceState.Stopped);
            }

            CancelExpoProbe();
            if (StopManagedProcess("expo"))
            {
                _expoLogsReadySeen = false;
                _externalExpoDetected = false;
                _activeExpoPort = DefaultExpoPort;
                lock (_lock) _expoState = ServiceState.Stopped;
                _lastNotifiedExpoState = ServiceState.Stopped;
                StatusChanged?.Invoke("expo", ServiceState.Stopped);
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
                long generation;
                CancellationToken probeToken;

                lock (_lock)
                {
                    if (!proc.Start()) return false;
                    if (key == "server")
                    {
                        _serverProcess = proc;
                        _serverState = ServiceState.Starting;
                        _lastNotifiedServerState = ServiceState.Starting;
                        _serverGeneration++;
                        generation = _serverGeneration;
                        CancelAndDisposeCts(ref _serverProbeCts);
                        _serverProbeCts = new CancellationTokenSource();
                        probeToken = _serverProbeCts.Token;
                    }
                    else
                    {
                        _expoProcess = proc;
                        _expoState = ServiceState.Starting;
                        _lastNotifiedExpoState = ServiceState.Starting;
                        _expoGeneration++;
                        generation = _expoGeneration;
                        CancelAndDisposeCts(ref _expoProbeCts);
                        _expoProbeCts = new CancellationTokenSource();
                        probeToken = _expoProbeCts.Token;
                    }
                }

                proc.BeginOutputReadLine();
                proc.BeginErrorReadLine();
                StatusChanged?.Invoke(key, ServiceState.Starting);

                if (key == "server")
                {
                    _ = RunServerReadinessProbeLoopAsync(generation, _serverPort, probeToken);
                }
                else
                {
                    _ = RunExpoReadinessProbeLoopAsync(generation, probeToken);
                }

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

            if (key == "server")
            {
                if (cleaned.Contains("Sirinduz Deck sunucusu çalışıyor:", StringComparison.OrdinalIgnoreCase) ||
                    cleaned.Contains("Sirinduz Deck sunucusu calisiyor:", StringComparison.OrdinalIgnoreCase))
                {
                    TriggerImmediateServerProbe();
                }
            }
            else if (key == "expo")
            {
                Match waitingMatch = WaitingPortRegex.Match(cleaned);
                if (waitingMatch.Success && int.TryParse(waitingMatch.Groups[1].Value, out int waitingPort) && waitingPort > 0 && waitingPort <= 65535)
                {
                    _activeExpoPort = waitingPort;
                }

                Match match = ExpoUrlRegex.Match(cleaned);
                if (match.Success)
                {
                    Match portMatch = ExpoUrlPortRegex.Match(match.Value);
                    if (portMatch.Success && int.TryParse(portMatch.Groups[1].Value, out int urlPort) && urlPort > 0 && urlPort <= 65535)
                    {
                        _activeExpoPort = urlPort;
                    }
                    ExpoUrlDetected?.Invoke(match.Value);
                }

                bool logsReadyLine = cleaned.Contains("Logs for your project will appear below", StringComparison.OrdinalIgnoreCase);
                bool waitingLine = cleaned.Contains("Waiting on http://", StringComparison.OrdinalIgnoreCase);
                if (logsReadyLine)
                {
                    _expoLogsReadySeen = true;
                }
                if (logsReadyLine || waitingLine)
                {
                    TriggerImmediateExpoProbe();
                }

                if (IsAsciiQrLine(cleaned)) return;
            }

            LogReceived?.Invoke(key, cleaned, isError);
        }

        private void TriggerImmediateServerProbe()
        {
            long generation;
            int port;
            CancellationToken token;

            lock (_lock)
            {
                if (_serverState != ServiceState.Starting || _serverProbeCts == null || _serverProbeCts.IsCancellationRequested) return;
                generation = _serverGeneration;
                port = _serverPort;
                token = _serverProbeCts.Token;
            }

            _ = TryVerifyServerReadyOnceAsync(generation, port, token);
        }

        private void TriggerImmediateExpoProbe()
        {
            long generation;
            CancellationToken token;

            lock (_lock)
            {
                if (_expoState != ServiceState.Starting || _expoProbeCts == null || _expoProbeCts.IsCancellationRequested) return;
                generation = _expoGeneration;
                token = _expoProbeCts.Token;
            }

            _ = TryVerifyExpoReadyOnceAsync(generation, token);
        }

        private async Task RunServerReadinessProbeLoopAsync(long generation, int port, CancellationToken ct)
        {
            while (!ct.IsCancellationRequested)
            {
                if (await TryVerifyServerReadyOnceAsync(generation, port, ct))
                {
                    return;
                }

                try
                {
                    await Task.Delay(200, ct);
                }
                catch (OperationCanceledException)
                {
                    return;
                }
            }
        }

        private async Task<bool> TryVerifyServerReadyOnceAsync(long generation, int port, CancellationToken ct)
        {
            if (ct.IsCancellationRequested) return false;

            lock (_lock)
            {
                if (generation != _serverGeneration || _serverState != ServiceState.Starting || !IsAlive(_serverProcess))
                {
                    return false;
                }
            }

            bool ready = await ProbeServerPingAsync(port, ct);
            if (!ready || ct.IsCancellationRequested) return false;

            bool transitioned = false;
            lock (_lock)
            {
                if (generation == _serverGeneration && _serverState == ServiceState.Starting && IsAlive(_serverProcess))
                {
                    _serverState = ServiceState.Running;
                    _lastNotifiedServerState = ServiceState.Running;
                    CancelAndDisposeCts(ref _serverProbeCts);
                    transitioned = true;
                }
            }

            if (transitioned)
            {
                StatusChanged?.Invoke("server", ServiceState.Running);
            }

            return transitioned;
        }

        private async Task<bool> ProbeServerPingAsync(int port, CancellationToken ct)
        {
            if (port <= 0) return false;

            using CancellationTokenSource timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
            timeoutCts.CancelAfter(400);

            try
            {
                string url = $"http://127.0.0.1:{port}/ping";
                using HttpResponseMessage res = await _probeHttp.GetAsync(url, timeoutCts.Token);
                if (res.StatusCode != HttpStatusCode.OK) return false;

                string body = await res.Content.ReadAsStringAsync(timeoutCts.Token);
                using JsonDocument doc = JsonDocument.Parse(body);
                JsonElement root = doc.RootElement;
                bool ok = root.TryGetProperty("ok", out JsonElement okProp) && okProp.ValueKind == JsonValueKind.True;
                string? service = root.TryGetProperty("service", out JsonElement svcProp) ? svcProp.GetString() : null;
                return ok && string.Equals(service, ExpectedServiceName, StringComparison.Ordinal);
            }
            catch
            {
                return false;
            }
        }

        private async Task RunExpoReadinessProbeLoopAsync(long generation, CancellationToken ct)
        {
            while (!ct.IsCancellationRequested)
            {
                if (await TryVerifyExpoReadyOnceAsync(generation, ct))
                {
                    return;
                }

                try
                {
                    await Task.Delay(300, ct);
                }
                catch (OperationCanceledException)
                {
                    return;
                }
            }
        }

        private async Task<bool> TryVerifyExpoReadyOnceAsync(long generation, CancellationToken ct)
        {
            if (ct.IsCancellationRequested) return false;

            lock (_lock)
            {
                if (generation != _expoGeneration || _expoState != ServiceState.Starting || !IsAlive(_expoProcess))
                {
                    return false;
                }
            }

            int port = _activeExpoPort;
            bool ready = await ProbeMetroStatusAsync(port, allowListeningFallback: _expoLogsReadySeen, ct);
            if (!ready || ct.IsCancellationRequested) return false;

            bool transitioned = false;
            lock (_lock)
            {
                if (generation == _expoGeneration && _expoState == ServiceState.Starting && IsAlive(_expoProcess))
                {
                    _expoState = ServiceState.Running;
                    _lastNotifiedExpoState = ServiceState.Running;
                    CancelAndDisposeCts(ref _expoProbeCts);
                    transitioned = true;
                }
            }

            if (transitioned)
            {
                StatusChanged?.Invoke("expo", ServiceState.Running);
            }

            return transitioned;
        }

        private async Task<bool> ProbeMetroStatusAsync(int port, bool allowListeningFallback, CancellationToken ct)
        {
            if (port <= 0) return false;

            using CancellationTokenSource timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
            timeoutCts.CancelAfter(500);

            try
            {
                string url = $"http://127.0.0.1:{port}/status";
                using HttpResponseMessage res = await _probeHttp.GetAsync(url, timeoutCts.Token);
                if (res.StatusCode == HttpStatusCode.OK)
                {
                    string body = await res.Content.ReadAsStringAsync(timeoutCts.Token);
                    if (body.Contains("packager-status:running", StringComparison.OrdinalIgnoreCase))
                    {
                        return true;
                    }
                    if (allowListeningFallback)
                    {
                        return true;
                    }
                }
            }
            catch
            {
            }

            return allowListeningFallback && !ct.IsCancellationRequested && IsPortListening(port);
        }

        private void CancelServerProbe()
        {
            lock (_lock)
            {
                _serverGeneration++;
                CancelAndDisposeCts(ref _serverProbeCts);
            }
        }

        private void CancelExpoProbe()
        {
            lock (_lock)
            {
                _expoGeneration++;
                CancelAndDisposeCts(ref _expoProbeCts);
            }
        }

        private static void CancelAndDisposeCts(ref CancellationTokenSource? cts)
        {
            if (cts == null) return;
            try
            {
                cts.Cancel();
            }
            catch
            {
            }
            try
            {
                cts.Dispose();
            }
            catch
            {
            }
            cts = null;
        }

        private void HandleExit(string key, Process exitedProc)
        {
            bool wasActive = false;
            lock (_lock)
            {
                if (key == "server" && ReferenceEquals(_serverProcess, exitedProc))
                {
                    _serverProcess = null;
                    _serverState = ServiceState.Stopped;
                    _lastNotifiedServerState = ServiceState.Stopped;
                    _serverGeneration++;
                    CancelAndDisposeCts(ref _serverProbeCts);
                    wasActive = true;
                }
                else if (key == "expo" && ReferenceEquals(_expoProcess, exitedProc))
                {
                    _expoProcess = null;
                    _expoState = ServiceState.Stopped;
                    _lastNotifiedExpoState = ServiceState.Stopped;
                    _expoGeneration++;
                    CancelAndDisposeCts(ref _expoProbeCts);
                    wasActive = true;
                }
            }

            if (wasActive)
            {
                if (key == "server")
                {
                    _verifiedExternalServerPid = null;
                }
                else
                {
                    _expoLogsReadySeen = false;
                    _externalExpoDetected = false;
                    _activeExpoPort = DefaultExpoPort;
                }

                LogReceived?.Invoke(key, "Süreç sonlandı.", false);
                StatusChanged?.Invoke(key, ServiceState.Stopped);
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
            catch (ArgumentException)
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
                int exitCode = killer.HasExited ? killer.ExitCode : -1;
                if (exitCode == 0 || exitCode == 128) return;
            }
            catch (InvalidOperationException)
            {
            }
            catch (ArgumentException)
            {
            }
            catch
            {
            }
        }

        private static bool IsPidAlive(int pid)
        {
            if (pid <= 0) return false;
            try
            {
                using Process proc = Process.GetProcessById(pid);
                return !proc.HasExited;
            }
            catch (ArgumentException)
            {
                return false;
            }
            catch (InvalidOperationException)
            {
                return false;
            }
            catch
            {
                return false;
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
            _probeHttp.Dispose();
            if (_ownsApiClient) _apiClient.Dispose();
        }
    }
}
