using QRCoder;
using SirinduzDeckStudio.Controls;

namespace SirinduzDeckStudio.Views
{
    public partial class LauncherView : UserControl
    {
        private const int MaxLogLines = 500;
        private string _activeTab = "server";
        private bool _expoRunning;
        private bool _hasExpoUrl;
        private readonly List<(string Time, string Message, Color Color)> _serverLogs = new();
        private readonly List<(string Time, string Message, Color Color)> _expoLogs = new();

        public string ActiveLogTab => _activeTab;

        public LauncherView()
        {
            InitializeComponent();
            btnTabServerLog.Click += (_, _) => SwitchLogTab("server");
            btnTabExpoLog.Click += (_, _) => SwitchLogTab("expo");
            btnClearLog.Click += (_, _) => ClearActiveLog();
            btnCopyUrl.Click += BtnCopyUrl_Click;
            SetServerRunning(false);
            SetExpoRunning(false);
        }

        protected override void OnLoad(EventArgs e)
        {
            base.OnLoad(e);
            if (DesignMode) return;

            AppendLog("server", "SirinduzDeckServer başlatılmaya hazır.", Theme.TextPrimary);
            AppendLog("expo", "Expo geliştirme sunucusu hazır.", Theme.TextMuted);
        }

        public void SetServerInfo(int port, string ip)
        {
            lblServerInfo.Text = $"Port: {port}  •  IP: {ip}";
        }

        public void SetServerRunning(bool running)
        {
            lblServerStatus.IsActive = running;
            btnServerStart.Enabled = !running;
            btnServerStop.Enabled = running;
            btnServerRestart.Enabled = running;
        }

        public void SetExpoRunning(bool running)
        {
            _expoRunning = running;
            lblExpoStatus.IsActive = running;
            btnExpoStart.Enabled = !running;
            btnExpoStop.Enabled = running;
            btnExpoRestart.Enabled = running;

            if (!running)
            {
                ClearConnectionQr();
            }
            else
            {
                UpdateQrVisibility();
            }
        }

        public void SetDeveloperMode(bool enabled)
        {
            pnlExpoCard.Visible = enabled;
            btnTabExpoLog.Visible = enabled;

            tlpTopCards.ColumnStyles[0].Width = enabled ? 34f : 50f;
            tlpTopCards.ColumnStyles[1].Width = enabled ? 34f : 0f;
            tlpTopCards.ColumnStyles[2].Width = enabled ? 32f : 50f;

            if (!enabled && _activeTab == "expo")
            {
                SwitchLogTab("server");
            }

            UpdateQrVisibility();
        }

        public void UpdateConnectionQr(string url)
        {
            if (string.IsNullOrWhiteSpace(url))
            {
                ClearConnectionQr();
                return;
            }

            lblConnectionUrl.Text = url;
            Image? oldImg = picQrCode.Image;
            picQrCode.Image = GenerateQrBitmap(url);
            oldImg?.Dispose();
            _hasExpoUrl = true;
            UpdateQrVisibility();
        }

        private void ClearConnectionQr()
        {
            _hasExpoUrl = false;
            lblConnectionUrl.Text = string.Empty;
            Image? oldImg = picQrCode.Image;
            picQrCode.Image = null;
            oldImg?.Dispose();
            UpdateQrVisibility();
        }

        private void UpdateQrVisibility()
        {
            bool visible = _expoRunning && _hasExpoUrl;
            picQrCode.Visible = visible;
            pnlQrCard.Visible = visible;
        }

        private void BtnCopyUrl_Click(object? sender, EventArgs e)
        {
            if (string.IsNullOrWhiteSpace(lblConnectionUrl.Text)) return;
            Clipboard.SetText(lblConnectionUrl.Text);
            string prev = btnCopyUrl.Text;
            btnCopyUrl.Text = "Kopyalandı";
            Task.Delay(1200).ContinueWith(_ =>
            {
                if (!IsDisposed && IsHandleCreated)
                {
                    BeginInvoke(() => btnCopyUrl.Text = prev);
                }
            });
        }

        public void SwitchLogTab(string tab)
        {
            _activeTab = tab;
            bool isServer = tab == "server";

            btnTabServerLog.FillColor = isServer ? Theme.Blue : Color.Transparent;
            btnTabServerLog.HoverColor = isServer ? Theme.BlueHover : Theme.BgSecondaryHover;
            btnTabServerLog.ForeColor = isServer ? Theme.TextPrimary : Theme.TextMuted;

            btnTabExpoLog.FillColor = !isServer ? Theme.Blue : Color.Transparent;
            btnTabExpoLog.HoverColor = !isServer ? Theme.BlueHover : Theme.BgSecondaryHover;
            btnTabExpoLog.ForeColor = !isServer ? Theme.TextPrimary : Theme.TextMuted;

            RedrawConsole();
        }

        public void AppendLog(string tab, string message, Color color)
        {
            string time = $"[{DateTime.Now:HH:mm:ss}] ";
            var list = tab == "server" ? _serverLogs : _expoLogs;
            list.Add((time, message, color));
            if (list.Count > MaxLogLines)
            {
                list.RemoveAt(0);
            }

            if (_activeTab == tab)
            {
                AppendLineToBox(time, message, color);
            }
        }

        private void ClearActiveLog()
        {
            if (_activeTab == "server") _serverLogs.Clear();
            else _expoLogs.Clear();
            rtbConsole.Clear();
        }

        private void RedrawConsole()
        {
            rtbConsole.Clear();
            var list = _activeTab == "server" ? _serverLogs : _expoLogs;
            foreach (var entry in list)
            {
                AppendLineToBox(entry.Time, entry.Message, entry.Color);
            }
        }

        private void AppendLineToBox(string time, string message, Color color)
        {
            rtbConsole.SelectionStart = rtbConsole.TextLength;
            rtbConsole.SelectionColor = Theme.PillGreenText;
            rtbConsole.AppendText(time);
            rtbConsole.SelectionColor = color;
            rtbConsole.AppendText(message + Environment.NewLine);
            rtbConsole.ScrollToCaret();
        }

        private static Bitmap GenerateQrBitmap(string content)
        {
            using QRCodeGenerator generator = new();
            using QRCodeData data = generator.CreateQrCode(content, QRCodeGenerator.ECCLevel.Q);
            using PngByteQRCode qr = new(data);
            byte[] pngBytes = qr.GetGraphic(8);
            using MemoryStream ms = new(pngBytes);
            using Image temp = Image.FromStream(ms);
            return new Bitmap(temp);
        }
    }
}
