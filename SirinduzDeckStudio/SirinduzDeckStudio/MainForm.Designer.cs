namespace SirinduzDeckStudio
{
    partial class MainForm
    {
        private System.ComponentModel.IContainer components = null;

        protected override void Dispose(bool disposing)
        {
            if (disposing && (components != null))
            {
                components.Dispose();
            }
            base.Dispose(disposing);
        }

        private void InitializeComponent()
        {
            components = new System.ComponentModel.Container();
            System.ComponentModel.ComponentResourceManager resources = new System.ComponentModel.ComponentResourceManager(typeof(MainForm));
            pnlSidebar = new Panel();
            badgePill1 = new SirinduzDeckStudio.Controls.BadgePill();
            label1 = new Label();
            pictureBox1 = new PictureBox();
            pnlSidebarStatus = new SirinduzDeckStudio.Controls.RadiusPanel();
            lblVersion = new Label();
            lblQuickExpoStatus = new Label();
            lblQuickServerStatus = new Label();
            btnNavSettings = new SirinduzDeckStudio.Controls.RadiusButton();
            btnNavMacros = new SirinduzDeckStudio.Controls.RadiusButton();
            btnNavHomeEditor = new SirinduzDeckStudio.Controls.RadiusButton();
            btnNavLauncher = new SirinduzDeckStudio.Controls.RadiusButton();
            pnlTopBar = new Panel();
            btnRefreshDevices = new SirinduzDeckStudio.Controls.RadiusButton();
            pnlDeviceBox = new SirinduzDeckStudio.Controls.RadiusPanel();
            lblActiveDevice = new Label();
            lblDeviceDot = new Label();
            lblDeviceLabel = new Label();
            lblPageTitle = new Label();
            pnlContent = new Panel();
            trayMenu = new ContextMenuStrip(components);
            miTrayShow = new ToolStripMenuItem();
            miTraySeparator = new ToolStripSeparator();
            miTrayExit = new ToolStripMenuItem();
            trayIcon = new NotifyIcon(components);
            pnlSidebar.SuspendLayout();
            ((System.ComponentModel.ISupportInitialize)pictureBox1).BeginInit();
            pnlSidebarStatus.SuspendLayout();
            pnlTopBar.SuspendLayout();
            pnlDeviceBox.SuspendLayout();
            trayMenu.SuspendLayout();
            SuspendLayout();
            // 
            // pnlSidebar
            // 
            pnlSidebar.BackColor = Color.FromArgb(21, 24, 33);
            pnlSidebar.Controls.Add(badgePill1);
            pnlSidebar.Controls.Add(label1);
            pnlSidebar.Controls.Add(pictureBox1);
            pnlSidebar.Controls.Add(pnlSidebarStatus);
            pnlSidebar.Controls.Add(btnNavSettings);
            pnlSidebar.Controls.Add(btnNavMacros);
            pnlSidebar.Controls.Add(btnNavHomeEditor);
            pnlSidebar.Controls.Add(btnNavLauncher);
            pnlSidebar.Dock = DockStyle.Left;
            pnlSidebar.Location = new Point(0, 0);
            pnlSidebar.Name = "pnlSidebar";
            pnlSidebar.Size = new Size(198, 681);
            pnlSidebar.TabIndex = 0;
            // 
            // badgePill1
            // 
            badgePill1.BackColor = Color.Transparent;
            badgePill1.BackgroundAlpha = 180;
            badgePill1.BorderColor = Color.DodgerBlue;
            badgePill1.BorderThickness = 2;
            badgePill1.FillColor = Color.FromArgb(0, 0, 64);
            badgePill1.Font = new Font("Segoe UI", 11F, FontStyle.Bold);
            badgePill1.ForeColor = Color.DodgerBlue;
            badgePill1.Location = new Point(50, 110);
            badgePill1.Name = "badgePill1";
            badgePill1.Size = new Size(100, 25);
            badgePill1.TabIndex = 10;
            badgePill1.Text = "Studio";
            // 
            // label1
            // 
            label1.AutoSize = true;
            label1.BackColor = Color.Transparent;
            label1.Font = new Font("Sylfaen", 15F, FontStyle.Regular, GraphicsUnit.Point, 162);
            label1.Location = new Point(37, 81);
            label1.Name = "label1";
            label1.Size = new Size(127, 26);
            label1.TabIndex = 8;
            label1.Text = "SirinduzDesk";
            // 
            // pictureBox1
            // 
            pictureBox1.BackColor = Color.Transparent;
            pictureBox1.Image = (Image)resources.GetObject("pictureBox1.Image");
            pictureBox1.Location = new Point(50, 3);
            pictureBox1.Name = "pictureBox1";
            pictureBox1.Size = new Size(100, 100);
            pictureBox1.SizeMode = PictureBoxSizeMode.Zoom;
            pictureBox1.TabIndex = 7;
            pictureBox1.TabStop = false;
            // 
            // pnlSidebarStatus
            // 
            pnlSidebarStatus.Anchor = AnchorStyles.Bottom | AnchorStyles.Left;
            pnlSidebarStatus.BackColor = Color.Transparent;
            pnlSidebarStatus.BorderColor = Color.FromArgb(42, 47, 62);
            pnlSidebarStatus.BorderRadius = 12;
            pnlSidebarStatus.Controls.Add(lblVersion);
            pnlSidebarStatus.Controls.Add(lblQuickExpoStatus);
            pnlSidebarStatus.Controls.Add(lblQuickServerStatus);
            pnlSidebarStatus.FillColor = Color.FromArgb(18, 20, 28);
            pnlSidebarStatus.Location = new Point(14, 573);
            pnlSidebarStatus.Name = "pnlSidebarStatus";
            pnlSidebarStatus.Size = new Size(178, 92);
            pnlSidebarStatus.TabIndex = 6;
            // 
            // lblVersion
            // 
            lblVersion.AutoSize = true;
            lblVersion.BackColor = Color.Transparent;
            lblVersion.Font = new Font("Segoe UI", 8F);
            lblVersion.ForeColor = Color.FromArgb(100, 108, 125);
            lblVersion.Location = new Point(12, 64);
            lblVersion.Name = "lblVersion";
            lblVersion.Size = new Size(36, 13);
            lblVersion.TabIndex = 2;
            lblVersion.Text = "v1.0.0";
            // 
            // lblQuickExpoStatus
            // 
            lblQuickExpoStatus.AutoSize = true;
            lblQuickExpoStatus.BackColor = Color.Transparent;
            lblQuickExpoStatus.Font = new Font("Segoe UI", 8.5F);
            lblQuickExpoStatus.ForeColor = Color.FromArgb(148, 156, 172);
            lblQuickExpoStatus.Location = new Point(12, 38);
            lblQuickExpoStatus.Name = "lblQuickExpoStatus";
            lblQuickExpoStatus.Size = new Size(83, 15);
            lblQuickExpoStatus.TabIndex = 1;
            lblQuickExpoStatus.Text = "●  Expo: Kapalı";
            // 
            // lblQuickServerStatus
            // 
            lblQuickServerStatus.AutoSize = true;
            lblQuickServerStatus.BackColor = Color.Transparent;
            lblQuickServerStatus.Font = new Font("Segoe UI", 8.5F);
            lblQuickServerStatus.ForeColor = Color.FromArgb(148, 156, 172);
            lblQuickServerStatus.Location = new Point(12, 14);
            lblQuickServerStatus.Name = "lblQuickServerStatus";
            lblQuickServerStatus.Size = new Size(98, 15);
            lblQuickServerStatus.TabIndex = 0;
            lblQuickServerStatus.Text = "●  Sunucu: Kapalı";
            // 
            // btnNavSettings
            // 
            btnNavSettings.BackColor = Color.Transparent;
            btnNavSettings.BorderColor = Color.Transparent;
            btnNavSettings.Cursor = Cursors.Hand;
            btnNavSettings.FillColor = Color.Transparent;
            btnNavSettings.Font = new Font("Segoe UI Semibold", 9.5F);
            btnNavSettings.ForeColor = Color.FromArgb(148, 156, 172);
            btnNavSettings.HoverColor = Color.FromArgb(34, 38, 52);
            btnNavSettings.Location = new Point(12, 328);
            btnNavSettings.Name = "btnNavSettings";
            btnNavSettings.Size = new Size(180, 42);
            btnNavSettings.TabIndex = 5;
            btnNavSettings.Text = "Ayarlar";
            btnNavSettings.TextAlign = ContentAlignment.MiddleLeft;
            // 
            // btnNavMacros
            // 
            btnNavMacros.BackColor = Color.Transparent;
            btnNavMacros.BorderColor = Color.Transparent;
            btnNavMacros.Cursor = Cursors.Hand;
            btnNavMacros.FillColor = Color.Transparent;
            btnNavMacros.Font = new Font("Segoe UI Semibold", 9.5F);
            btnNavMacros.ForeColor = Color.FromArgb(148, 156, 172);
            btnNavMacros.HoverColor = Color.FromArgb(34, 38, 52);
            btnNavMacros.Location = new Point(12, 278);
            btnNavMacros.Name = "btnNavMacros";
            btnNavMacros.Size = new Size(180, 42);
            btnNavMacros.TabIndex = 4;
            btnNavMacros.Text = "Makrolar";
            btnNavMacros.TextAlign = ContentAlignment.MiddleLeft;
            // 
            // btnNavHomeEditor
            // 
            btnNavHomeEditor.BackColor = Color.Transparent;
            btnNavHomeEditor.BorderColor = Color.Transparent;
            btnNavHomeEditor.Cursor = Cursors.Hand;
            btnNavHomeEditor.FillColor = Color.Transparent;
            btnNavHomeEditor.Font = new Font("Segoe UI Semibold", 9.5F);
            btnNavHomeEditor.ForeColor = Color.FromArgb(148, 156, 172);
            btnNavHomeEditor.HoverColor = Color.FromArgb(34, 38, 52);
            btnNavHomeEditor.Location = new Point(12, 228);
            btnNavHomeEditor.Name = "btnNavHomeEditor";
            btnNavHomeEditor.Size = new Size(180, 42);
            btnNavHomeEditor.TabIndex = 3;
            btnNavHomeEditor.Text = "Ana Sayfa";
            btnNavHomeEditor.TextAlign = ContentAlignment.MiddleLeft;
            // 
            // btnNavLauncher
            // 
            btnNavLauncher.BackColor = Color.Transparent;
            btnNavLauncher.BorderColor = Color.Transparent;
            btnNavLauncher.Cursor = Cursors.Hand;
            btnNavLauncher.FillColor = Color.FromArgb(29, 112, 245);
            btnNavLauncher.Font = new Font("Segoe UI Semibold", 9.5F);
            btnNavLauncher.ForeColor = Color.FromArgb(243, 244, 246);
            btnNavLauncher.HoverColor = Color.FromArgb(49, 128, 255);
            btnNavLauncher.Location = new Point(12, 178);
            btnNavLauncher.Name = "btnNavLauncher";
            btnNavLauncher.Size = new Size(180, 42);
            btnNavLauncher.TabIndex = 2;
            btnNavLauncher.Text = "Başlatıcı";
            btnNavLauncher.TextAlign = ContentAlignment.MiddleLeft;
            // 
            // pnlTopBar
            // 
            pnlTopBar.BackColor = Color.FromArgb(15, 17, 23);
            pnlTopBar.Controls.Add(btnRefreshDevices);
            pnlTopBar.Controls.Add(pnlDeviceBox);
            pnlTopBar.Controls.Add(lblDeviceLabel);
            pnlTopBar.Controls.Add(lblPageTitle);
            pnlTopBar.Dock = DockStyle.Top;
            pnlTopBar.Location = new Point(198, 0);
            pnlTopBar.Name = "pnlTopBar";
            pnlTopBar.Size = new Size(966, 64);
            pnlTopBar.TabIndex = 1;
            // 
            // btnRefreshDevices
            // 
            btnRefreshDevices.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            btnRefreshDevices.BackColor = Color.Transparent;
            btnRefreshDevices.BorderColor = Color.FromArgb(42, 47, 62);
            btnRefreshDevices.BorderRadius = 9;
            btnRefreshDevices.Cursor = Cursors.Hand;
            btnRefreshDevices.FillColor = Color.FromArgb(25, 28, 38);
            btnRefreshDevices.Font = new Font("Segoe UI", 11.5F);
            btnRefreshDevices.ForeColor = Color.FromArgb(243, 244, 246);
            btnRefreshDevices.HoverColor = Color.FromArgb(46, 51, 69);
            btnRefreshDevices.Location = new Point(910, 15);
            btnRefreshDevices.Name = "btnRefreshDevices";
            btnRefreshDevices.Size = new Size(36, 34);
            btnRefreshDevices.TabIndex = 3;
            btnRefreshDevices.Text = "↻";
            // 
            // pnlDeviceBox
            // 
            pnlDeviceBox.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            pnlDeviceBox.BackColor = Color.Transparent;
            pnlDeviceBox.BorderColor = Color.FromArgb(42, 47, 62);
            pnlDeviceBox.BorderRadius = 9;
            pnlDeviceBox.Controls.Add(lblActiveDevice);
            pnlDeviceBox.Controls.Add(lblDeviceDot);
            pnlDeviceBox.FillColor = Color.FromArgb(25, 28, 38);
            pnlDeviceBox.Location = new Point(740, 15);
            pnlDeviceBox.Name = "pnlDeviceBox";
            pnlDeviceBox.Padding = new Padding(10, 0, 10, 0);
            pnlDeviceBox.Size = new Size(160, 34);
            pnlDeviceBox.TabIndex = 2;
            // 
            // lblActiveDevice
            // 
            lblActiveDevice.AutoEllipsis = true;
            lblActiveDevice.BackColor = Color.Transparent;
            lblActiveDevice.Dock = DockStyle.Fill;
            lblActiveDevice.Font = new Font("Segoe UI", 9.5F);
            lblActiveDevice.ForeColor = Color.FromArgb(243, 244, 246);
            lblActiveDevice.Location = new Point(28, 0);
            lblActiveDevice.Name = "lblActiveDevice";
            lblActiveDevice.Size = new Size(122, 34);
            lblActiveDevice.TabIndex = 1;
            lblActiveDevice.Text = "Cihaz Bekleniyor...";
            lblActiveDevice.TextAlign = ContentAlignment.MiddleLeft;
            // 
            // lblDeviceDot
            // 
            lblDeviceDot.BackColor = Color.Transparent;
            lblDeviceDot.Dock = DockStyle.Left;
            lblDeviceDot.Font = new Font("Segoe UI", 10F);
            lblDeviceDot.ForeColor = Color.FromArgb(148, 156, 172);
            lblDeviceDot.Location = new Point(10, 0);
            lblDeviceDot.Name = "lblDeviceDot";
            lblDeviceDot.Size = new Size(18, 34);
            lblDeviceDot.TabIndex = 0;
            lblDeviceDot.Text = "●";
            lblDeviceDot.TextAlign = ContentAlignment.MiddleLeft;
            // 
            // lblDeviceLabel
            // 
            lblDeviceLabel.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            lblDeviceLabel.AutoSize = true;
            lblDeviceLabel.BackColor = Color.Transparent;
            lblDeviceLabel.Font = new Font("Segoe UI", 9.5F);
            lblDeviceLabel.ForeColor = Color.FromArgb(148, 156, 172);
            lblDeviceLabel.Location = new Point(656, 22);
            lblDeviceLabel.Name = "lblDeviceLabel";
            lblDeviceLabel.Size = new Size(71, 17);
            lblDeviceLabel.TabIndex = 1;
            lblDeviceLabel.Text = "Aktif Cihaz:";
            // 
            // lblPageTitle
            // 
            lblPageTitle.AutoSize = true;
            lblPageTitle.BackColor = Color.Transparent;
            lblPageTitle.Font = new Font("Segoe UI", 14F, FontStyle.Bold);
            lblPageTitle.ForeColor = Color.FromArgb(243, 244, 246);
            lblPageTitle.Location = new Point(24, 18);
            lblPageTitle.Name = "lblPageTitle";
            lblPageTitle.Size = new Size(83, 25);
            lblPageTitle.TabIndex = 0;
            lblPageTitle.Text = "Başlatıcı";
            // 
            // pnlContent
            // 
            pnlContent.BackColor = Color.FromArgb(15, 17, 23);
            pnlContent.Dock = DockStyle.Fill;
            pnlContent.Location = new Point(198, 64);
            pnlContent.Name = "pnlContent";
            pnlContent.Size = new Size(966, 617);
            pnlContent.TabIndex = 2;
            // 
            // trayMenu
            // 
            trayMenu.Items.AddRange(new ToolStripItem[] { miTrayShow, miTraySeparator, miTrayExit });
            trayMenu.Name = "trayMenu";
            trayMenu.Size = new Size(163, 54);
            // 
            // miTrayShow
            // 
            miTrayShow.Name = "miTrayShow";
            miTrayShow.Size = new Size(162, 22);
            miTrayShow.Text = "Pencereyi Göster";
            // 
            // miTraySeparator
            // 
            miTraySeparator.Name = "miTraySeparator";
            miTraySeparator.Size = new Size(159, 6);
            // 
            // miTrayExit
            // 
            miTrayExit.Name = "miTrayExit";
            miTrayExit.Size = new Size(162, 22);
            miTrayExit.Text = "Tamamen Çık";
            // 
            // trayIcon
            // 
            trayIcon.ContextMenuStrip = trayMenu;
            trayIcon.Text = "SirinduzDeck Studio";
            // 
            // MainForm
            // 
            AutoScaleDimensions = new SizeF(7F, 15F);
            AutoScaleMode = AutoScaleMode.Font;
            BackColor = Color.FromArgb(15, 17, 23);
            ClientSize = new Size(1164, 681);
            Controls.Add(pnlContent);
            Controls.Add(pnlTopBar);
            Controls.Add(pnlSidebar);
            DoubleBuffered = true;
            ForeColor = Color.FromArgb(243, 244, 246);
            Icon = (Icon)resources.GetObject("$this.Icon");
            MinimumSize = new Size(1000, 640);
            Name = "MainForm";
            StartPosition = FormStartPosition.CenterScreen;
            Text = "SirinduzDeck Studio";
            pnlSidebar.ResumeLayout(false);
            pnlSidebar.PerformLayout();
            ((System.ComponentModel.ISupportInitialize)pictureBox1).EndInit();
            pnlSidebarStatus.ResumeLayout(false);
            pnlSidebarStatus.PerformLayout();
            pnlTopBar.ResumeLayout(false);
            pnlTopBar.PerformLayout();
            pnlDeviceBox.ResumeLayout(false);
            trayMenu.ResumeLayout(false);
            ResumeLayout(false);
        }

        private System.Windows.Forms.Panel pnlSidebar = null!;
        private SirinduzDeckStudio.Controls.RadiusPanel pnlSidebarStatus = null!;
        private System.Windows.Forms.Label lblVersion = null!;
        internal System.Windows.Forms.Label lblQuickExpoStatus = null!;
        internal System.Windows.Forms.Label lblQuickServerStatus = null!;
        internal SirinduzDeckStudio.Controls.RadiusButton btnNavSettings = null!;
        internal SirinduzDeckStudio.Controls.RadiusButton btnNavMacros = null!;
        internal SirinduzDeckStudio.Controls.RadiusButton btnNavHomeEditor = null!;
        internal SirinduzDeckStudio.Controls.RadiusButton btnNavLauncher = null!;
        private System.Windows.Forms.Panel pnlTopBar = null!;
        internal SirinduzDeckStudio.Controls.RadiusButton btnRefreshDevices = null!;
        private SirinduzDeckStudio.Controls.RadiusPanel pnlDeviceBox = null!;
        private System.Windows.Forms.Label lblDeviceLabel = null!;
        internal System.Windows.Forms.Label lblPageTitle = null!;
        internal System.Windows.Forms.Panel pnlContent = null!;
        private System.Windows.Forms.ContextMenuStrip trayMenu = null!;
        private System.Windows.Forms.ToolStripMenuItem miTrayShow = null!;
        private System.Windows.Forms.ToolStripSeparator miTraySeparator = null!;
        private System.Windows.Forms.ToolStripMenuItem miTrayExit = null!;
        internal System.Windows.Forms.NotifyIcon trayIcon = null!;
        internal System.Windows.Forms.Label lblDeviceDot = null!;
        internal System.Windows.Forms.Label lblActiveDevice = null!;
        private PictureBox pictureBox1;
        private Label label1;
        private Controls.BadgePill badgePill1;
    }
}
