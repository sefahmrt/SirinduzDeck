using System.Text.Json;
using Microsoft.Win32;

namespace SirinduzDeckStudio.Services
{
    public class AppConfig
    {
        public string MobileProjectPath { get; set; } = string.Empty;
        public string ServerProjectPath { get; set; } = string.Empty;
        public int ServerPort { get; set; } = 3000;
        public bool DeveloperMode { get; set; } = true;
        public bool AutoStartServer { get; set; } = false;
        public bool MinimizeToTray { get; set; } = true;
        public bool StartWithWindows { get; set; } = false;

        private static readonly string ConfigDirectory = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
            "SirinduzDeckStudio");
        private static readonly string ConfigFilePath = Path.Combine(ConfigDirectory, "studio-config.json");
        private static readonly string LegacyConfigFilePath = Path.Combine(AppContext.BaseDirectory, "studio-config.json");
        private static readonly JsonSerializerOptions JsonOptions = new() { WriteIndented = true };

        public static AppConfig Load()
        {
            AppConfig config = new();
            try
            {
                string? sourcePath = File.Exists(ConfigFilePath)
                    ? ConfigFilePath
                    : File.Exists(LegacyConfigFilePath)
                        ? LegacyConfigFilePath
                        : null;

                if (sourcePath != null)
                {
                    string json = File.ReadAllText(sourcePath);
                    AppConfig? loaded = JsonSerializer.Deserialize<AppConfig>(json);
                    if (loaded != null) config = loaded;
                }
            }
            catch
            {
            }

            AutoDetectPaths(config);
            return config;
        }

        public bool Save() => Save(out _);

        public bool Save(out string? errorMessage)
        {
            errorMessage = null;
            try
            {
                Directory.CreateDirectory(ConfigDirectory);
                string json = JsonSerializer.Serialize(this, JsonOptions);
                File.WriteAllText(ConfigFilePath, json);
                ApplyWindowsStartup(StartWithWindows);
                return true;
            }
            catch (Exception ex)
            {
                errorMessage = ex.Message;
                return false;
            }
        }

        private static void AutoDetectPaths(AppConfig config)
        {
            string bundledServer = Path.Combine(AppContext.BaseDirectory, "server");
            if (string.IsNullOrWhiteSpace(config.ServerProjectPath) && File.Exists(Path.Combine(bundledServer, "server.js")))
            {
                config.ServerProjectPath = bundledServer;
            }

            DirectoryInfo? dir = new DirectoryInfo(AppContext.BaseDirectory);
            for (int i = 0; i < 8 && dir != null; i++, dir = dir.Parent)
            {
                if (string.IsNullOrWhiteSpace(config.MobileProjectPath) && File.Exists(Path.Combine(dir.FullName, "package.json")) && File.Exists(Path.Combine(dir.FullName, "App.js")))
                {
                    config.MobileProjectPath = dir.FullName;
                }

                string nestedServer = Path.Combine(dir.FullName, "SirinduzDeckServer");
                if (string.IsNullOrWhiteSpace(config.ServerProjectPath) && File.Exists(Path.Combine(nestedServer, "server.js")))
                {
                    config.ServerProjectPath = nestedServer;
                }

                string siblingDeck = Path.Combine(dir.FullName, "SirinduzDeck");
                if (string.IsNullOrWhiteSpace(config.MobileProjectPath) && File.Exists(Path.Combine(siblingDeck, "package.json")))
                {
                    config.MobileProjectPath = siblingDeck;
                }

                string siblingServer = Path.Combine(siblingDeck, "SirinduzDeckServer");
                if (string.IsNullOrWhiteSpace(config.ServerProjectPath) && File.Exists(Path.Combine(siblingServer, "server.js")))
                {
                    config.ServerProjectPath = siblingServer;
                }
            }
        }


        private static void ApplyWindowsStartup(bool enable)
        {
            try
            {
                using RegistryKey? key = Registry.CurrentUser.OpenSubKey(@"SOFTWARE\Microsoft\Windows\CurrentVersion\Run", true);
                if (key == null) return;

                if (enable)
                {
                    key.SetValue("SirinduzDeckStudio", $"\"{Application.ExecutablePath}\"");
                }
                else
                {
                    key.DeleteValue("SirinduzDeckStudio", false);
                }
            }
            catch
            {
            }
        }
    }
}
