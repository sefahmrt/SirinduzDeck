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

        private static readonly string ConfigFilePath = Path.Combine(AppContext.BaseDirectory, "studio-config.json");
        private static readonly JsonSerializerOptions JsonOptions = new() { WriteIndented = true };

        public static AppConfig Load()
        {
            AppConfig config = new();
            try
            {
                if (File.Exists(ConfigFilePath))
                {
                    string json = File.ReadAllText(ConfigFilePath);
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

        public void Save()
        {
            string json = JsonSerializer.Serialize(this, JsonOptions);
            File.WriteAllText(ConfigFilePath, json);
            ApplyWindowsStartup(StartWithWindows);
        }

        private static void AutoDetectPaths(AppConfig config)
        {
            string bundledServer = Path.Combine(AppContext.BaseDirectory, "server");
            if (string.IsNullOrWhiteSpace(config.ServerProjectPath) && File.Exists(Path.Combine(bundledServer, "server.js")))
            {
                config.ServerProjectPath = bundledServer;
            }

            DirectoryInfo? dir = new DirectoryInfo(AppContext.BaseDirectory);
            for (int i = 0; i < 6 && dir != null; i++, dir = dir.Parent)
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
