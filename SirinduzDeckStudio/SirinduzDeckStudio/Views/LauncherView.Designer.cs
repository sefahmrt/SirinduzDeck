namespace SirinduzDeckStudio.Views
{
    partial class LauncherView
    {
        private System.ComponentModel.IContainer components = null;

        protected override void Dispose(bool disposing)
        {
            if (disposing)
            {
                DisposeBatteryTelemetry();
                if (components != null)
                {
                    components.Dispose();
                }
            }
            base.Dispose(disposing);
        }

        private void InitializeBatteryStrip()
        {
            components ??= new System.ComponentModel.Container();
            batteryToolTip = new ToolTip(components);
            pnlBatteryStripHost = new Panel();
            pnlBatteryStrip = new SirinduzDeckStudio.Controls.RadiusPanel();
            tlpBatteryStrip = new TableLayoutPanel();
            lblBatteryTitle = new Label();
            lblBatteryPc = new Label();
            lblBatteryDevices = new Label();
            btnBatteryRefresh = new SirinduzDeckStudio.Controls.RadiusButton();

            pnlBatteryStripHost.SuspendLayout();
            pnlBatteryStrip.SuspendLayout();
            tlpBatteryStrip.SuspendLayout();

            pnlBatteryStripHost.BackColor = Color.FromArgb(11, 14, 22);
            pnlBatteryStripHost.Controls.Add(pnlBatteryStrip);
            pnlBatteryStripHost.Dock = DockStyle.Bottom;
            pnlBatteryStripHost.Name = "pnlBatteryStripHost";
            pnlBatteryStripHost.Padding = new Padding(14, 0, 14, 12);
            pnlBatteryStripHost.Size = new Size(900, 48);

            pnlBatteryStrip.BackColor = Color.Transparent;
            pnlBatteryStrip.BorderColor = Color.FromArgb(42, 47, 62);
            pnlBatteryStrip.BorderRadius = 12;
            pnlBatteryStrip.Controls.Add(tlpBatteryStrip);
            pnlBatteryStrip.Dock = DockStyle.Fill;
            pnlBatteryStrip.FillColor = Color.FromArgb(24, 29, 43);
            pnlBatteryStrip.Name = "pnlBatteryStrip";
            pnlBatteryStrip.Padding = new Padding(12, 4, 8, 4);

            tlpBatteryStrip.BackColor = Color.Transparent;
            tlpBatteryStrip.ColumnCount = 4;
            tlpBatteryStrip.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
            tlpBatteryStrip.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
            tlpBatteryStrip.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            tlpBatteryStrip.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 32F));
            tlpBatteryStrip.Controls.Add(lblBatteryTitle, 0, 0);
            tlpBatteryStrip.Controls.Add(lblBatteryPc, 1, 0);
            tlpBatteryStrip.Controls.Add(lblBatteryDevices, 2, 0);
            tlpBatteryStrip.Controls.Add(btnBatteryRefresh, 3, 0);
            tlpBatteryStrip.Dock = DockStyle.Fill;
            tlpBatteryStrip.Margin = new Padding(0);
            tlpBatteryStrip.Name = "tlpBatteryStrip";
            tlpBatteryStrip.RowCount = 1;
            tlpBatteryStrip.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

            lblBatteryTitle.AutoSize = true;
            lblBatteryTitle.BackColor = Color.Transparent;
            lblBatteryTitle.Dock = DockStyle.Fill;
            lblBatteryTitle.Font = new Font("Segoe UI Semibold", 9F);
            lblBatteryTitle.ForeColor = Color.FromArgb(243, 244, 246);
            lblBatteryTitle.Margin = new Padding(0, 0, 12, 0);
            lblBatteryTitle.Name = "lblBatteryTitle";
            lblBatteryTitle.Text = "Pil Durumu";
            lblBatteryTitle.TextAlign = ContentAlignment.MiddleLeft;

            lblBatteryPc.AutoSize = true;
            lblBatteryPc.BackColor = Color.Transparent;
            lblBatteryPc.Dock = DockStyle.Fill;
            lblBatteryPc.Font = new Font("Segoe UI", 9F);
            lblBatteryPc.ForeColor = Color.FromArgb(148, 156, 172);
            lblBatteryPc.Margin = new Padding(0, 0, 14, 0);
            lblBatteryPc.Name = "lblBatteryPc";
            lblBatteryPc.Text = "Sunucu kapalı";
            lblBatteryPc.TextAlign = ContentAlignment.MiddleLeft;

            lblBatteryDevices.AutoEllipsis = true;
            lblBatteryDevices.BackColor = Color.Transparent;
            lblBatteryDevices.Dock = DockStyle.Fill;
            lblBatteryDevices.Font = new Font("Segoe UI", 9F);
            lblBatteryDevices.ForeColor = Color.FromArgb(148, 156, 172);
            lblBatteryDevices.Margin = new Padding(0, 0, 8, 0);
            lblBatteryDevices.Name = "lblBatteryDevices";
            lblBatteryDevices.Text = "Bluetooth: —";
            lblBatteryDevices.TextAlign = ContentAlignment.MiddleLeft;

            btnBatteryRefresh.BackColor = Color.Transparent;
            btnBatteryRefresh.BorderColor = Color.FromArgb(42, 47, 62);
            btnBatteryRefresh.BorderRadius = 7;
            btnBatteryRefresh.Cursor = Cursors.Hand;
            btnBatteryRefresh.Dock = DockStyle.Fill;
            btnBatteryRefresh.Enabled = false;
            btnBatteryRefresh.FillColor = Color.FromArgb(34, 38, 52);
            btnBatteryRefresh.Font = new Font("Segoe UI", 10F);
            btnBatteryRefresh.ForeColor = Color.FromArgb(243, 244, 246);
            btnBatteryRefresh.HoverColor = Color.FromArgb(46, 51, 69);
            btnBatteryRefresh.Margin = new Padding(2, 1, 0, 1);
            btnBatteryRefresh.Name = "btnBatteryRefresh";
            btnBatteryRefresh.Text = "↻";

            batteryToolTip.SetToolTip(btnBatteryRefresh, "Pil bilgisini yenile");

            tlpBatteryStrip.ResumeLayout(false);
            tlpBatteryStrip.PerformLayout();
            pnlBatteryStrip.ResumeLayout(false);
            pnlBatteryStripHost.ResumeLayout(false);

            Controls.Add(pnlBatteryStripHost);
        }

        private void InitializeComponent()
        {
            tlpTopCards = new TableLayoutPanel();
            pnlServerCard = new SirinduzDeckStudio.Controls.RadiusPanel();
            lblServerInfo = new Label();
            tlpServerButtons = new TableLayoutPanel();
            btnServerStart = new SirinduzDeckStudio.Controls.RadiusButton();
            btnServerRestart = new SirinduzDeckStudio.Controls.RadiusButton();
            pnlServerHeader = new Panel();
            lblServerStatus = new SirinduzDeckStudio.Controls.StatusPill();
            lblServerTitle = new Label();
            pnlExpoCard = new SirinduzDeckStudio.Controls.RadiusPanel();
            btnExpoQr = new SirinduzDeckStudio.Controls.RadiusButton();
            chkExpoClearCache = new SirinduzDeckStudio.Controls.DarkCheckBox();
            tlpExpoButtons = new TableLayoutPanel();
            btnExpoStart = new SirinduzDeckStudio.Controls.RadiusButton();
            btnExpoRestart = new SirinduzDeckStudio.Controls.RadiusButton();
            pnlExpoHeader = new Panel();
            lblExpoStatus = new SirinduzDeckStudio.Controls.StatusPill();
            lblExpoTitle = new Label();
            tlpConsoles = new TableLayoutPanel();
            pnlConsoleCard = new SirinduzDeckStudio.Controls.RadiusPanel();
            pnlConsoleInner = new SirinduzDeckStudio.Controls.RadiusPanel();
            rtbConsole = new RichTextBox();
            pnlConsoleHeader = new Panel();
            lblServerLogTitle = new Label();
            btnOpenFolder = new SirinduzDeckStudio.Controls.RadiusButton();
            pnlConsoleSpacer = new Panel();
            btnClearLog = new SirinduzDeckStudio.Controls.RadiusButton();
            pnlExpoConsoleCard = new SirinduzDeckStudio.Controls.RadiusPanel();
            pnlExpoConsoleInner = new SirinduzDeckStudio.Controls.RadiusPanel();
            rtbExpoConsole = new RichTextBox();
            pnlExpoConsoleHeader = new Panel();
            lblExpoLogTitle = new Label();
            btnExpoOpenFolder = new SirinduzDeckStudio.Controls.RadiusButton();
            pnlExpoConsoleSpacer = new Panel();
            btnExpoClearLog = new SirinduzDeckStudio.Controls.RadiusButton();
            tlpTopCards.SuspendLayout();
            pnlServerCard.SuspendLayout();
            tlpServerButtons.SuspendLayout();
            pnlServerHeader.SuspendLayout();
            pnlExpoCard.SuspendLayout();
            tlpExpoButtons.SuspendLayout();
            pnlExpoHeader.SuspendLayout();
            tlpConsoles.SuspendLayout();
            pnlConsoleCard.SuspendLayout();
            pnlConsoleInner.SuspendLayout();
            pnlConsoleHeader.SuspendLayout();
            pnlExpoConsoleCard.SuspendLayout();
            pnlExpoConsoleInner.SuspendLayout();
            pnlExpoConsoleHeader.SuspendLayout();
            SuspendLayout();

            tlpTopCards.BackColor = Color.Transparent;
            tlpTopCards.ColumnCount = 2;
            tlpTopCards.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50F));
            tlpTopCards.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50F));
            tlpTopCards.Controls.Add(pnlServerCard, 0, 0);
            tlpTopCards.Controls.Add(pnlExpoCard, 1, 0);
            tlpTopCards.Dock = DockStyle.Top;
            tlpTopCards.Location = new Point(0, 0);
            tlpTopCards.Name = "tlpTopCards";
            tlpTopCards.Padding = new Padding(0, 0, 0, 14);
            tlpTopCards.RowCount = 1;
            tlpTopCards.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            tlpTopCards.Size = new Size(900, 232);
            tlpTopCards.TabIndex = 0;

            pnlServerCard.BackColor = Color.Transparent;
            pnlServerCard.BorderColor = Color.FromArgb(42, 47, 62);
            pnlServerCard.Controls.Add(lblServerInfo);
            pnlServerCard.Controls.Add(tlpServerButtons);
            pnlServerCard.Controls.Add(pnlServerHeader);
            pnlServerCard.Dock = DockStyle.Fill;
            pnlServerCard.FillColor = Color.FromArgb(25, 28, 38);
            pnlServerCard.Location = new Point(0, 0);
            pnlServerCard.Margin = new Padding(0, 0, 12, 0);
            pnlServerCard.Name = "pnlServerCard";
            pnlServerCard.Size = new Size(438, 218);
            pnlServerCard.TabIndex = 0;

            lblServerInfo.AutoSize = true;
            lblServerInfo.BackColor = Color.Transparent;
            lblServerInfo.Font = new Font("Segoe UI", 9.5F);
            lblServerInfo.ForeColor = Color.FromArgb(148, 156, 172);
            lblServerInfo.Location = new Point(18, 56);
            lblServerInfo.Name = "lblServerInfo";
            lblServerInfo.Size = new Size(177, 17);
            lblServerInfo.TabIndex = 1;
            lblServerInfo.Text = "Port: 3000  •  IP: 192.168.1.42";

            tlpServerButtons.BackColor = Color.Transparent;
            tlpServerButtons.ColumnCount = 2;
            tlpServerButtons.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            tlpServerButtons.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 50F));
            tlpServerButtons.Controls.Add(btnServerStart, 0, 0);
            tlpServerButtons.Controls.Add(btnServerRestart, 1, 0);
            tlpServerButtons.Dock = DockStyle.Bottom;
            tlpServerButtons.Location = new Point(0, 162);
            tlpServerButtons.Name = "tlpServerButtons";
            tlpServerButtons.Padding = new Padding(18, 4, 18, 16);
            tlpServerButtons.RowCount = 1;
            tlpServerButtons.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            tlpServerButtons.Size = new Size(438, 56);
            tlpServerButtons.TabIndex = 2;

            btnServerStart.BackColor = Color.Transparent;
            btnServerStart.BorderColor = Color.Transparent;
            btnServerStart.BorderRadius = 9;
            btnServerStart.Cursor = Cursors.Hand;
            btnServerStart.Dock = DockStyle.Fill;
            btnServerStart.FillColor = Color.FromArgb(22, 163, 74);
            btnServerStart.Font = new Font("Segoe UI Semibold", 9.5F);
            btnServerStart.ForeColor = Color.FromArgb(243, 244, 246);
            btnServerStart.HoverColor = Color.FromArgb(34, 185, 89);
            btnServerStart.Location = new Point(18, 4);
            btnServerStart.Margin = new Padding(0, 0, 8, 0);
            btnServerStart.Name = "btnServerStart";
            btnServerStart.Size = new Size(344, 36);
            btnServerStart.TabIndex = 0;
            btnServerStart.Text = "▶  Başlat";

            btnServerRestart.BackColor = Color.Transparent;
            btnServerRestart.BorderColor = Color.FromArgb(42, 47, 62);
            btnServerRestart.BorderRadius = 9;
            btnServerRestart.Cursor = Cursors.Hand;
            btnServerRestart.Dock = DockStyle.Fill;
            btnServerRestart.FillColor = Color.FromArgb(34, 38, 52);
            btnServerRestart.Font = new Font("Segoe UI", 12F);
            btnServerRestart.ForeColor = Color.FromArgb(243, 244, 246);
            btnServerRestart.HoverColor = Color.FromArgb(46, 51, 69);
            btnServerRestart.Location = new Point(370, 4);
            btnServerRestart.Margin = new Padding(0);
            btnServerRestart.Name = "btnServerRestart";
            btnServerRestart.Size = new Size(50, 36);
            btnServerRestart.TabIndex = 1;
            btnServerRestart.Text = "↻";

            pnlServerHeader.BackColor = Color.Transparent;
            pnlServerHeader.Controls.Add(lblServerStatus);
            pnlServerHeader.Controls.Add(lblServerTitle);
            pnlServerHeader.Dock = DockStyle.Top;
            pnlServerHeader.Location = new Point(0, 0);
            pnlServerHeader.Name = "pnlServerHeader";
            pnlServerHeader.Padding = new Padding(18, 14, 16, 0);
            pnlServerHeader.Size = new Size(438, 48);
            pnlServerHeader.TabIndex = 0;

            lblServerStatus.BackColor = Color.Transparent;
            lblServerStatus.Dock = DockStyle.Right;
            lblServerStatus.Font = new Font("Segoe UI", 8.5F, FontStyle.Bold);
            lblServerStatus.Location = new Point(320, 14);
            lblServerStatus.Name = "lblServerStatus";
            lblServerStatus.Size = new Size(102, 34);
            lblServerStatus.TabIndex = 1;
            lblServerStatus.Text = "Durduruldu";

            lblServerTitle.AutoSize = true;
            lblServerTitle.BackColor = Color.Transparent;
            lblServerTitle.Dock = DockStyle.Left;
            lblServerTitle.Font = new Font("Segoe UI Semibold", 11.5F);
            lblServerTitle.ForeColor = Color.FromArgb(243, 244, 246);
            lblServerTitle.Location = new Point(18, 14);
            lblServerTitle.Name = "lblServerTitle";
            lblServerTitle.Size = new Size(123, 21);
            lblServerTitle.TabIndex = 0;
            lblServerTitle.Text = "Node.js Sunucu";

            pnlExpoCard.BackColor = Color.Transparent;
            pnlExpoCard.BorderColor = Color.FromArgb(42, 47, 62);
            pnlExpoCard.Controls.Add(btnExpoQr);
            pnlExpoCard.Controls.Add(chkExpoClearCache);
            pnlExpoCard.Controls.Add(tlpExpoButtons);
            pnlExpoCard.Controls.Add(pnlExpoHeader);
            pnlExpoCard.Dock = DockStyle.Fill;
            pnlExpoCard.FillColor = Color.FromArgb(25, 28, 38);
            pnlExpoCard.Location = new Point(450, 0);
            pnlExpoCard.Margin = new Padding(0);
            pnlExpoCard.Name = "pnlExpoCard";
            pnlExpoCard.Size = new Size(450, 218);
            pnlExpoCard.TabIndex = 1;

            btnExpoQr.Anchor = AnchorStyles.Bottom | AnchorStyles.Right;
            btnExpoQr.BackColor = Color.Transparent;
            btnExpoQr.BorderColor = Color.FromArgb(42, 47, 62);
            btnExpoQr.BorderRadius = 9;
            btnExpoQr.Cursor = Cursors.Hand;
            btnExpoQr.FillColor = Color.FromArgb(34, 38, 52);
            btnExpoQr.Font = new Font("Segoe UI Semibold", 9.5F);
            btnExpoQr.ForeColor = Color.FromArgb(243, 244, 246);
            btnExpoQr.HoverColor = Color.FromArgb(46, 51, 69);
            btnExpoQr.Location = new Point(382, 122);
            btnExpoQr.Name = "btnExpoQr";
            btnExpoQr.Size = new Size(50, 36);
            btnExpoQr.TabIndex = 3;
            btnExpoQr.Text = "QR";

            chkExpoClearCache.BackColor = Color.Transparent;
            chkExpoClearCache.Cursor = Cursors.Hand;
            chkExpoClearCache.Font = new Font("Segoe UI", 9.5F);
            chkExpoClearCache.ForeColor = Color.FromArgb(243, 244, 246);
            chkExpoClearCache.Location = new Point(18, 54);
            chkExpoClearCache.Name = "chkExpoClearCache";
            chkExpoClearCache.Size = new Size(230, 26);
            chkExpoClearCache.TabIndex = 1;
            chkExpoClearCache.Text = "Önbelleği temizle (-c)";

            tlpExpoButtons.BackColor = Color.Transparent;
            tlpExpoButtons.ColumnCount = 2;
            tlpExpoButtons.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            tlpExpoButtons.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 50F));
            tlpExpoButtons.Controls.Add(btnExpoStart, 0, 0);
            tlpExpoButtons.Controls.Add(btnExpoRestart, 1, 0);
            tlpExpoButtons.Dock = DockStyle.Bottom;
            tlpExpoButtons.Location = new Point(0, 162);
            tlpExpoButtons.Name = "tlpExpoButtons";
            tlpExpoButtons.Padding = new Padding(18, 4, 18, 16);
            tlpExpoButtons.RowCount = 1;
            tlpExpoButtons.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            tlpExpoButtons.Size = new Size(450, 56);
            tlpExpoButtons.TabIndex = 2;

            btnExpoStart.BackColor = Color.Transparent;
            btnExpoStart.BorderColor = Color.Transparent;
            btnExpoStart.BorderRadius = 9;
            btnExpoStart.Cursor = Cursors.Hand;
            btnExpoStart.Dock = DockStyle.Fill;
            btnExpoStart.FillColor = Color.FromArgb(22, 163, 74);
            btnExpoStart.Font = new Font("Segoe UI Semibold", 9.5F);
            btnExpoStart.ForeColor = Color.FromArgb(243, 244, 246);
            btnExpoStart.HoverColor = Color.FromArgb(34, 185, 89);
            btnExpoStart.Location = new Point(18, 4);
            btnExpoStart.Margin = new Padding(0, 0, 8, 0);
            btnExpoStart.Name = "btnExpoStart";
            btnExpoStart.Size = new Size(356, 36);
            btnExpoStart.TabIndex = 0;
            btnExpoStart.Text = "▶  Başlat";

            btnExpoRestart.BackColor = Color.Transparent;
            btnExpoRestart.BorderColor = Color.FromArgb(42, 47, 62);
            btnExpoRestart.BorderRadius = 9;
            btnExpoRestart.Cursor = Cursors.Hand;
            btnExpoRestart.Dock = DockStyle.Fill;
            btnExpoRestart.FillColor = Color.FromArgb(34, 38, 52);
            btnExpoRestart.Font = new Font("Segoe UI", 12F);
            btnExpoRestart.ForeColor = Color.FromArgb(243, 244, 246);
            btnExpoRestart.HoverColor = Color.FromArgb(46, 51, 69);
            btnExpoRestart.Location = new Point(382, 4);
            btnExpoRestart.Margin = new Padding(0);
            btnExpoRestart.Name = "btnExpoRestart";
            btnExpoRestart.Size = new Size(50, 36);
            btnExpoRestart.TabIndex = 1;
            btnExpoRestart.Text = "↻";

            pnlExpoHeader.BackColor = Color.Transparent;
            pnlExpoHeader.Controls.Add(lblExpoStatus);
            pnlExpoHeader.Controls.Add(lblExpoTitle);
            pnlExpoHeader.Dock = DockStyle.Top;
            pnlExpoHeader.Location = new Point(0, 0);
            pnlExpoHeader.Name = "pnlExpoHeader";
            pnlExpoHeader.Padding = new Padding(18, 14, 16, 0);
            pnlExpoHeader.Size = new Size(450, 48);
            pnlExpoHeader.TabIndex = 0;

            lblExpoStatus.BackColor = Color.Transparent;
            lblExpoStatus.Dock = DockStyle.Right;
            lblExpoStatus.Font = new Font("Segoe UI", 8.5F, FontStyle.Bold);
            lblExpoStatus.Location = new Point(332, 14);
            lblExpoStatus.Name = "lblExpoStatus";
            lblExpoStatus.Size = new Size(102, 34);
            lblExpoStatus.TabIndex = 1;
            lblExpoStatus.Text = "Durduruldu";

            lblExpoTitle.AutoSize = true;
            lblExpoTitle.BackColor = Color.Transparent;
            lblExpoTitle.Dock = DockStyle.Left;
            lblExpoTitle.Font = new Font("Segoe UI Semibold", 11.5F);
            lblExpoTitle.ForeColor = Color.FromArgb(243, 244, 246);
            lblExpoTitle.Location = new Point(18, 14);
            lblExpoTitle.Name = "lblExpoTitle";
            lblExpoTitle.Size = new Size(124, 21);
            lblExpoTitle.TabIndex = 0;
            lblExpoTitle.Text = "Expo Geliştirme";

            tlpConsoles.BackColor = Color.Transparent;
            tlpConsoles.ColumnCount = 2;
            tlpConsoles.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50F));
            tlpConsoles.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50F));
            tlpConsoles.Controls.Add(pnlConsoleCard, 0, 0);
            tlpConsoles.Controls.Add(pnlExpoConsoleCard, 1, 0);
            tlpConsoles.Dock = DockStyle.Fill;
            tlpConsoles.Location = new Point(0, 232);
            tlpConsoles.Name = "tlpConsoles";
            tlpConsoles.RowCount = 1;
            tlpConsoles.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            tlpConsoles.Size = new Size(900, 348);
            tlpConsoles.TabIndex = 1;

            pnlConsoleCard.BackColor = Color.Transparent;
            pnlConsoleCard.BorderColor = Color.FromArgb(42, 47, 62);
            pnlConsoleCard.Controls.Add(pnlConsoleInner);
            pnlConsoleCard.Controls.Add(pnlConsoleHeader);
            pnlConsoleCard.Dock = DockStyle.Fill;
            pnlConsoleCard.FillColor = Color.FromArgb(25, 28, 38);
            pnlConsoleCard.Location = new Point(0, 0);
            pnlConsoleCard.Margin = new Padding(0, 0, 12, 0);
            pnlConsoleCard.Name = "pnlConsoleCard";
            pnlConsoleCard.Padding = new Padding(16, 14, 16, 16);
            pnlConsoleCard.Size = new Size(438, 348);
            pnlConsoleCard.TabIndex = 0;

            pnlConsoleInner.BackColor = Color.Transparent;
            pnlConsoleInner.BorderColor = Color.FromArgb(42, 47, 62);
            pnlConsoleInner.BorderRadius = 10;
            pnlConsoleInner.Controls.Add(rtbConsole);
            pnlConsoleInner.Dock = DockStyle.Fill;
            pnlConsoleInner.FillColor = Color.FromArgb(11, 13, 18);
            pnlConsoleInner.Location = new Point(16, 62);
            pnlConsoleInner.Name = "pnlConsoleInner";
            pnlConsoleInner.Padding = new Padding(12);
            pnlConsoleInner.Size = new Size(406, 270);
            pnlConsoleInner.TabIndex = 1;

            rtbConsole.BackColor = Color.FromArgb(11, 13, 18);
            rtbConsole.BorderStyle = BorderStyle.None;
            rtbConsole.DetectUrls = false;
            rtbConsole.Dock = DockStyle.Fill;
            rtbConsole.Font = new Font("Consolas", 9.5F);
            rtbConsole.ForeColor = Color.FromArgb(243, 244, 246);
            rtbConsole.Location = new Point(12, 12);
            rtbConsole.Name = "rtbConsole";
            rtbConsole.ReadOnly = true;
            rtbConsole.Size = new Size(382, 246);
            rtbConsole.TabIndex = 0;
            rtbConsole.Text = "";

            pnlConsoleHeader.BackColor = Color.Transparent;
            pnlConsoleHeader.Controls.Add(lblServerLogTitle);
            pnlConsoleHeader.Controls.Add(btnOpenFolder);
            pnlConsoleHeader.Controls.Add(pnlConsoleSpacer);
            pnlConsoleHeader.Controls.Add(btnClearLog);
            pnlConsoleHeader.Dock = DockStyle.Top;
            pnlConsoleHeader.Location = new Point(16, 14);
            pnlConsoleHeader.Name = "pnlConsoleHeader";
            pnlConsoleHeader.Padding = new Padding(0, 0, 0, 12);
            pnlConsoleHeader.Size = new Size(406, 48);
            pnlConsoleHeader.TabIndex = 0;

            lblServerLogTitle.AutoSize = true;
            lblServerLogTitle.BackColor = Color.Transparent;
            lblServerLogTitle.Dock = DockStyle.Left;
            lblServerLogTitle.Font = new Font("Segoe UI Semibold", 10.5F);
            lblServerLogTitle.ForeColor = Color.FromArgb(243, 244, 246);
            lblServerLogTitle.Location = new Point(0, 0);
            lblServerLogTitle.Name = "lblServerLogTitle";
            lblServerLogTitle.Size = new Size(106, 36);
            lblServerLogTitle.TabIndex = 0;
            lblServerLogTitle.Text = "Sunucu Logları";
            lblServerLogTitle.TextAlign = ContentAlignment.MiddleLeft;

            btnOpenFolder.BackColor = Color.Transparent;
            btnOpenFolder.BorderColor = Color.FromArgb(42, 47, 62);
            btnOpenFolder.BorderRadius = 8;
            btnOpenFolder.Cursor = Cursors.Hand;
            btnOpenFolder.Dock = DockStyle.Right;
            btnOpenFolder.FillColor = Color.FromArgb(34, 38, 52);
            btnOpenFolder.Font = new Font("Segoe UI", 9F);
            btnOpenFolder.ForeColor = Color.FromArgb(243, 244, 246);
            btnOpenFolder.HoverColor = Color.FromArgb(46, 51, 69);
            btnOpenFolder.Location = new Point(196, 0);
            btnOpenFolder.Name = "btnOpenFolder";
            btnOpenFolder.Size = new Size(108, 36);
            btnOpenFolder.TabIndex = 1;
            btnOpenFolder.Text = "Klasörü Aç";

            pnlConsoleSpacer.BackColor = Color.Transparent;
            pnlConsoleSpacer.Dock = DockStyle.Right;
            pnlConsoleSpacer.Location = new Point(304, 0);
            pnlConsoleSpacer.Name = "pnlConsoleSpacer";
            pnlConsoleSpacer.Size = new Size(10, 36);
            pnlConsoleSpacer.TabIndex = 2;

            btnClearLog.BackColor = Color.Transparent;
            btnClearLog.BorderColor = Color.FromArgb(42, 47, 62);
            btnClearLog.BorderRadius = 8;
            btnClearLog.Cursor = Cursors.Hand;
            btnClearLog.Dock = DockStyle.Right;
            btnClearLog.FillColor = Color.FromArgb(34, 38, 52);
            btnClearLog.Font = new Font("Segoe UI", 9F);
            btnClearLog.ForeColor = Color.FromArgb(243, 244, 246);
            btnClearLog.HoverColor = Color.FromArgb(46, 51, 69);
            btnClearLog.Location = new Point(314, 0);
            btnClearLog.Name = "btnClearLog";
            btnClearLog.Size = new Size(92, 36);
            btnClearLog.TabIndex = 3;
            btnClearLog.Text = "Temizle";

            pnlExpoConsoleCard.BackColor = Color.Transparent;
            pnlExpoConsoleCard.BorderColor = Color.FromArgb(42, 47, 62);
            pnlExpoConsoleCard.Controls.Add(pnlExpoConsoleInner);
            pnlExpoConsoleCard.Controls.Add(pnlExpoConsoleHeader);
            pnlExpoConsoleCard.Dock = DockStyle.Fill;
            pnlExpoConsoleCard.FillColor = Color.FromArgb(25, 28, 38);
            pnlExpoConsoleCard.Location = new Point(450, 0);
            pnlExpoConsoleCard.Margin = new Padding(0);
            pnlExpoConsoleCard.Name = "pnlExpoConsoleCard";
            pnlExpoConsoleCard.Padding = new Padding(16, 14, 16, 16);
            pnlExpoConsoleCard.Size = new Size(450, 348);
            pnlExpoConsoleCard.TabIndex = 1;

            pnlExpoConsoleInner.BackColor = Color.Transparent;
            pnlExpoConsoleInner.BorderColor = Color.FromArgb(42, 47, 62);
            pnlExpoConsoleInner.BorderRadius = 10;
            pnlExpoConsoleInner.Controls.Add(rtbExpoConsole);
            pnlExpoConsoleInner.Dock = DockStyle.Fill;
            pnlExpoConsoleInner.FillColor = Color.FromArgb(11, 13, 18);
            pnlExpoConsoleInner.Location = new Point(16, 62);
            pnlExpoConsoleInner.Name = "pnlExpoConsoleInner";
            pnlExpoConsoleInner.Padding = new Padding(12);
            pnlExpoConsoleInner.Size = new Size(418, 270);
            pnlExpoConsoleInner.TabIndex = 1;

            rtbExpoConsole.BackColor = Color.FromArgb(11, 13, 18);
            rtbExpoConsole.BorderStyle = BorderStyle.None;
            rtbExpoConsole.DetectUrls = false;
            rtbExpoConsole.Dock = DockStyle.Fill;
            rtbExpoConsole.Font = new Font("Consolas", 9.5F);
            rtbExpoConsole.ForeColor = Color.FromArgb(243, 244, 246);
            rtbExpoConsole.Location = new Point(12, 12);
            rtbExpoConsole.Name = "rtbExpoConsole";
            rtbExpoConsole.ReadOnly = true;
            rtbExpoConsole.Size = new Size(394, 246);
            rtbExpoConsole.TabIndex = 0;
            rtbExpoConsole.Text = "";

            pnlExpoConsoleHeader.BackColor = Color.Transparent;
            pnlExpoConsoleHeader.Controls.Add(lblExpoLogTitle);
            pnlExpoConsoleHeader.Controls.Add(btnExpoOpenFolder);
            pnlExpoConsoleHeader.Controls.Add(pnlExpoConsoleSpacer);
            pnlExpoConsoleHeader.Controls.Add(btnExpoClearLog);
            pnlExpoConsoleHeader.Dock = DockStyle.Top;
            pnlExpoConsoleHeader.Location = new Point(16, 14);
            pnlExpoConsoleHeader.Name = "pnlExpoConsoleHeader";
            pnlExpoConsoleHeader.Padding = new Padding(0, 0, 0, 12);
            pnlExpoConsoleHeader.Size = new Size(418, 48);
            pnlExpoConsoleHeader.TabIndex = 0;

            lblExpoLogTitle.AutoSize = true;
            lblExpoLogTitle.BackColor = Color.Transparent;
            lblExpoLogTitle.Dock = DockStyle.Left;
            lblExpoLogTitle.Font = new Font("Segoe UI Semibold", 10.5F);
            lblExpoLogTitle.ForeColor = Color.FromArgb(243, 244, 246);
            lblExpoLogTitle.Location = new Point(0, 0);
            lblExpoLogTitle.Name = "lblExpoLogTitle";
            lblExpoLogTitle.Size = new Size(92, 36);
            lblExpoLogTitle.TabIndex = 0;
            lblExpoLogTitle.Text = "Expo Logları";
            lblExpoLogTitle.TextAlign = ContentAlignment.MiddleLeft;

            btnExpoOpenFolder.BackColor = Color.Transparent;
            btnExpoOpenFolder.BorderColor = Color.FromArgb(42, 47, 62);
            btnExpoOpenFolder.BorderRadius = 8;
            btnExpoOpenFolder.Cursor = Cursors.Hand;
            btnExpoOpenFolder.Dock = DockStyle.Right;
            btnExpoOpenFolder.FillColor = Color.FromArgb(34, 38, 52);
            btnExpoOpenFolder.Font = new Font("Segoe UI", 9F);
            btnExpoOpenFolder.ForeColor = Color.FromArgb(243, 244, 246);
            btnExpoOpenFolder.HoverColor = Color.FromArgb(46, 51, 69);
            btnExpoOpenFolder.Location = new Point(208, 0);
            btnExpoOpenFolder.Name = "btnExpoOpenFolder";
            btnExpoOpenFolder.Size = new Size(108, 36);
            btnExpoOpenFolder.TabIndex = 1;
            btnExpoOpenFolder.Text = "Klasörü Aç";

            pnlExpoConsoleSpacer.BackColor = Color.Transparent;
            pnlExpoConsoleSpacer.Dock = DockStyle.Right;
            pnlExpoConsoleSpacer.Location = new Point(316, 0);
            pnlExpoConsoleSpacer.Name = "pnlExpoConsoleSpacer";
            pnlExpoConsoleSpacer.Size = new Size(10, 36);
            pnlExpoConsoleSpacer.TabIndex = 2;

            btnExpoClearLog.BackColor = Color.Transparent;
            btnExpoClearLog.BorderColor = Color.FromArgb(42, 47, 62);
            btnExpoClearLog.BorderRadius = 8;
            btnExpoClearLog.Cursor = Cursors.Hand;
            btnExpoClearLog.Dock = DockStyle.Right;
            btnExpoClearLog.FillColor = Color.FromArgb(34, 38, 52);
            btnExpoClearLog.Font = new Font("Segoe UI", 9F);
            btnExpoClearLog.ForeColor = Color.FromArgb(243, 244, 246);
            btnExpoClearLog.HoverColor = Color.FromArgb(46, 51, 69);
            btnExpoClearLog.Location = new Point(326, 0);
            btnExpoClearLog.Name = "btnExpoClearLog";
            btnExpoClearLog.Size = new Size(92, 36);
            btnExpoClearLog.TabIndex = 3;
            btnExpoClearLog.Text = "Temizle";

            AutoScaleDimensions = new SizeF(7F, 15F);
            AutoScaleMode = AutoScaleMode.Font;
            BackColor = Color.FromArgb(15, 17, 23);
            Controls.Add(tlpConsoles);
            Controls.Add(tlpTopCards);
            Name = "LauncherView";
            Size = new Size(900, 580);
            tlpTopCards.ResumeLayout(false);
            pnlServerCard.ResumeLayout(false);
            pnlServerCard.PerformLayout();
            tlpServerButtons.ResumeLayout(false);
            pnlServerHeader.ResumeLayout(false);
            pnlServerHeader.PerformLayout();
            pnlExpoCard.ResumeLayout(false);
            tlpExpoButtons.ResumeLayout(false);
            pnlExpoHeader.ResumeLayout(false);
            pnlExpoHeader.PerformLayout();
            tlpConsoles.ResumeLayout(false);
            pnlConsoleCard.ResumeLayout(false);
            pnlConsoleInner.ResumeLayout(false);
            pnlConsoleHeader.ResumeLayout(false);
            pnlConsoleHeader.PerformLayout();
            pnlExpoConsoleCard.ResumeLayout(false);
            pnlExpoConsoleInner.ResumeLayout(false);
            pnlExpoConsoleHeader.ResumeLayout(false);
            pnlExpoConsoleHeader.PerformLayout();
            ResumeLayout(false);
        }

        private TableLayoutPanel tlpTopCards = null!;
        private SirinduzDeckStudio.Controls.RadiusPanel pnlServerCard = null!;
        internal Label lblServerInfo = null!;
        private TableLayoutPanel tlpServerButtons = null!;
        internal SirinduzDeckStudio.Controls.RadiusButton btnServerStart = null!;
        internal SirinduzDeckStudio.Controls.RadiusButton btnServerRestart = null!;
        private Panel pnlServerHeader = null!;
        private Label lblServerTitle = null!;
        internal SirinduzDeckStudio.Controls.StatusPill lblServerStatus = null!;
        private SirinduzDeckStudio.Controls.RadiusPanel pnlExpoCard = null!;
        internal SirinduzDeckStudio.Controls.RadiusButton btnExpoQr = null!;
        internal SirinduzDeckStudio.Controls.DarkCheckBox chkExpoClearCache = null!;
        private TableLayoutPanel tlpExpoButtons = null!;
        internal SirinduzDeckStudio.Controls.RadiusButton btnExpoStart = null!;
        internal SirinduzDeckStudio.Controls.RadiusButton btnExpoRestart = null!;
        private Panel pnlExpoHeader = null!;
        private Label lblExpoTitle = null!;
        internal SirinduzDeckStudio.Controls.StatusPill lblExpoStatus = null!;
        private TableLayoutPanel tlpConsoles = null!;
        private SirinduzDeckStudio.Controls.RadiusPanel pnlConsoleCard = null!;
        private SirinduzDeckStudio.Controls.RadiusPanel pnlConsoleInner = null!;
        internal RichTextBox rtbConsole = null!;
        private Panel pnlConsoleHeader = null!;
        private Label lblServerLogTitle = null!;
        internal SirinduzDeckStudio.Controls.RadiusButton btnOpenFolder = null!;
        private Panel pnlConsoleSpacer = null!;
        internal SirinduzDeckStudio.Controls.RadiusButton btnClearLog = null!;
        private SirinduzDeckStudio.Controls.RadiusPanel pnlExpoConsoleCard = null!;
        private SirinduzDeckStudio.Controls.RadiusPanel pnlExpoConsoleInner = null!;
        internal RichTextBox rtbExpoConsole = null!;
        private Panel pnlExpoConsoleHeader = null!;
        private Label lblExpoLogTitle = null!;
        internal SirinduzDeckStudio.Controls.RadiusButton btnExpoOpenFolder = null!;
        private Panel pnlExpoConsoleSpacer = null!;
        internal SirinduzDeckStudio.Controls.RadiusButton btnExpoClearLog = null!;
        private ToolTip batteryToolTip = null!;
        private Panel pnlBatteryStripHost = null!;
        private SirinduzDeckStudio.Controls.RadiusPanel pnlBatteryStrip = null!;
        private TableLayoutPanel tlpBatteryStrip = null!;
        private Label lblBatteryTitle = null!;
        private Label lblBatteryPc = null!;
        private Label lblBatteryDevices = null!;
        private SirinduzDeckStudio.Controls.RadiusButton btnBatteryRefresh = null!;
    }
}
