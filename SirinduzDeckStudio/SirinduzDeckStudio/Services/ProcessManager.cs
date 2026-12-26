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

        private Process? _serverProcess;
        private Process? _expoProcess;
        private int _serverPort = 3000;
        private bool? _lastServerRunning;
        private bool? _lastExpoRunning;
        private readonly object _lock = new();

        public event Action<string, string, bool>? LogReceived;
        public event Action<string, bool>? StatusChanged;
        public event Action<string>? ExpoUrlDetected;

        public bool IsServerRunning => IsAlive(_serverProcess) || IsPortListening(_serverPort);
        public bool IsExpoRunning => IsAlive(_expoProcess) || IsPortListening(ExpoPort);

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

        public void SyncExternalStates(int serverPort, bool forceNotify = false)
        {
            _serverPort = serverPort;

            bool serverManaged = IsAlive(_serverProcess);
            bool serverRunning = serverManaged || IsPortListening(_serverPort);
            if (forceNotify || _lastServerRunning != serverRunning)
            {
                bool hadPrev = _lastServerRunning.HasValue;
                _lastServerRunning = serverRunning;

                if (!serverManaged)
                {
                    if (serverRunning)
                    {
                        LogReceived?.Invoke("server", $"Arka planda çalışan harici sunucu algılandı (Port: {_serverPort}).", false);
                    }
                    else if (hadPrev)
                    {
                        LogReceived?.Invoke("server", "Harici sunucu kapandı.", false);
                    }
                }

                StatusChanged?.Invoke("server", serverRunning);
            }

            bool expoManaged = IsAlive(_expoProcess);
            bool expoRunning = expoManaged || IsPortListening(ExpoPort);
            if (forceNotify || _lastExpoRunning != expoRunning)
            {
                bool hadPrev = _lastExpoRunning.HasValue;
                _lastExpoRunning = expoRunning;

                if (!expoManaged)
                {
                    if (expoRunning)
                    {
                        LogReceived?.Invoke("expo", $"Arka planda çalışan harici Expo algılandı (Port: {ExpoPort}).", false);
                    }
                    else if (hadPrev)
                    {
                        LogReceived?.Invoke("expo", "Harici Expo süreci kapandı.", false);
                    }
                }

                StatusChanged?.Invoke("expo", expoRunning);
            }
        }

        public bool StartServer(string serverDir, int port)
        {
            _serverPort = port;
            if (IsServerRunning)
            {
                LogReceived?.Invoke("server", $"Sunucu zaten çalışıyor (Port: {port}).", false);
                SyncExternalStates(port, forceNotify: true);
                return true;
            }

            if (string.IsNullOrWhiteSpace(serverDir) || !File.Exists(Path.Combine(serverDir, "server.js")))
            {
                LogReceived?.Invoke("server", "Hata: server.js bulunamadı. Ayarlar sekmesinden Sunucu Klasörünü seçin.", true);
                return false;
            }

            string bundledNode = Path.Combine(AppContext.BaseDirectory, "runtime", "node.exe");
            string nodeExe = File.Exists(bundledNode) ? bundledNode : "node";

            LogReceived?.Invoke("server", $"{Path.GetFileName(nodeExe)} server.js başlatılıyor (Port: {port})...", false);
            return StartProcess("server", serverDir, nodeExe, "server.js", new Dictionary<string, string>
            {
                ["PORT"] = port.ToString()
            });

        }

        public bool StartExpo(string mobileDir, bool clearCache)
        {
            if (IsExpoRunning)
            {
                LogReceived?.Invoke("expo", $"Expo zaten çalışıyor (Port: {ExpoPort}).", false);
                SyncExternalStates(_serverPort, forceNotify: true);
                return true;
            }

            if (string.IsNullOrWhiteSpace(mobileDir) || !File.Exists(Path.Combine(mobileDir, "package.json")))
            {
                LogReceived?.Invoke("expo", "Hata: package.json bulunamadı. Ayarlar sekmesinden Mobil Proje Klasörünü seçin.", true);
                return false;
            }

            string command = clearCache ? "npx expo start -c" : "npx expo start";
            LogReceived?.Invoke("expo", $"{command} başlatılıyor...", false);
            return StartProcess("expo", mobileDir, "cmd.exe", $"/c chcp 65001 >nul && {command}", null);
        }

        public void StopServer()
        {
            StopProcess("server", killExternal: true);
        }

        public void StopExpo()
        {
            StopProcess("expo", killExternal: true);
        }

        public async Task RestartServerAsync(string serverDir, int port)
        {
            StopServer();
            await Task.Delay(500);
            StartServer(serverDir, port);
        }

        public async Task RestartExpoAsync(string mobileDir, bool clearCache)
        {
            StopExpo();
            await Task.Delay(500);
            StartExpo(mobileDir, clearCache);
        }

        public void StopAll()
        {
            StopProcess("server", killExternal: false);
            StopProcess("expo", killExternal: false);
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
                bool stillListening = key == "server" ? IsPortListening(_serverPort) : IsPortListening(ExpoPort);
                if (key == "server") _lastServerRunning = stillListening;
                else _lastExpoRunning = stillListening;

                LogReceived?.Invoke(key, "Süreç sonlandı.", false);
                StatusChanged?.Invoke(key, stillListening);
                exitedProc.Dispose();
            }
        }

        private void StopProcess(string key, bool killExternal)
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

            bool hadManaged = target != null;
            if (target != null)
            {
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
            }

            int targetPort = key == "server" ? _serverPort : ExpoPort;
            if (hadManaged || killExternal)
            {
                KillNodeListeningOnPort(targetPort);
            }

            if (hadManaged || killExternal)
            {
                bool stillRunning = IsPortListening(targetPort);
                if (key == "server") _lastServerRunning = stillRunning;
                else _lastExpoRunning = stillRunning;

                LogReceived?.Invoke(key, stillRunning ? "Süreç kapatılamadı." : "Süreç durduruldu.", stillRunning);
                StatusChanged?.Invoke(key, stillRunning);
            }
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

        private static void KillNodeListeningOnPort(int port)
        {
            try
            {
                using Process netstat = new()
                {
                    StartInfo = new ProcessStartInfo
                    {
                        FileName = "netstat.exe",
                        Arguments = "-ano -p tcp",
                        UseShellExecute = false,
                        CreateNoWindow = true,
                        RedirectStandardOutput = true
                    }
                };
                netstat.Start();
                string output = netstat.StandardOutput.ReadToEnd();
                netstat.WaitForExit(2000);

                string portSuffix = $":{port}";
                foreach (string rawLine in output.Split('\n'))
                {
                    string[] parts = rawLine.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries);
                    if (parts.Length < 5) continue;
                    if (!parts[1].EndsWith(portSuffix, StringComparison.Ordinal)) continue;
                    if (!parts[2].EndsWith(":0", StringComparison.Ordinal)) continue;
                    if (!int.TryParse(parts[^1], out int pid) || pid <= 0) continue;

                    try
                    {
                        using Process p = Process.GetProcessById(pid);
                        if (p.ProcessName.Equals("node", StringComparison.OrdinalIgnoreCase))
                        {
                            KillProcessTree(pid);
                        }
                    }
                    catch
                    {
                    }
                }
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
        }
    }
}
