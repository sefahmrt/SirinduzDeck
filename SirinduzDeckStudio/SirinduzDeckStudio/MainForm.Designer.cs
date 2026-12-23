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
            pnlSidebar = new Panel();
            pnlSidebarStatus = new SirinduzDeckStudio.Controls.RadiusPanel();
            lblVersion = new Label();
            lblQuickExpoStatus = new Label();
            lblQuickServerStatus = new Label();
            btnNavSettings = new SirinduzDeckStudio.Controls.RadiusButton();
            btnNavMacros = new SirinduzDeckStudio.Controls.RadiusButton();
            btnNavHomeEditor = new SirinduzDeckStudio.Controls.RadiusButton();
            btnNavLauncher = new SirinduzDeckStudio.Controls.RadiusButton();
            lblAppSub = new Label();
            lblAppLogo = new Label();
            pnlTopBar = new Panel();
            btnRefreshDevices = new SirinduzDeckStudio.Controls.RadiusButton();
            pnlDeviceBox = new SirinduzDeckStudio.Controls.RadiusPanel();
            lblDeviceLabel = new Label();
            lblPageTitle = new Label();
            pnlContent = new Panel();
            trayMenu = new ContextMenuStrip(components);
            miTrayShow = new ToolStripMenuItem();
            miTraySeparator = new ToolStripSeparator();
            miTrayExit = new ToolStripMenuItem();
            trayIcon = new NotifyIcon(components);
            lblDeviceDot = new System.Windows.Forms.Label();
            lblActiveDevice = new System.Windows.Forms.Label();
            pnlSidebar.SuspendLayout();
            pnlSidebarStatus.SuspendLayout();
            pnlTopBar.SuspendLayout();
            trayMenu.SuspendLayout();
            SuspendLayout();
            // 
            // pnlSidebar
            // 
            pnlSidebar.BackColor = Color.FromArgb(21, 24, 33);
            pnlSidebar.Controls.Add(pnlSidebarStatus);
            pnlSidebar.Controls.Add(btnNavSettings);
            pnlSidebar.Controls.Add(btnNavMacros);
            pnlSidebar.Controls.Add(btnNavHomeEditor);
            pnlSidebar.Controls.Add(btnNavLauncher);
            pnlSidebar.Controls.Add(lblAppSub);
            pnlSidebar.Controls.Add(lblAppLogo);
            pnlSidebar.Dock = DockStyle.Left;
            pnlSidebar.Location = new Point(0, 0);
            pnlSidebar.Name = "pnlSidebar";
            pnlSidebar.Size = new Size(220, 681);
            pnlSidebar.TabIndex = 0;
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
            pnlSidebarStatus.Size = new Size(192, 92);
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
            btnNavSettings.Location = new Point(14, 246);
            btnNavSettings.Name = "btnNavSettings";
            btnNavSettings.Size = new Size(192, 42);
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
            btnNavMacros.Location = new Point(14, 196);
            btnNavMacros.Name = "btnNavMacros";
            btnNavMacros.Size = new Size(192, 42);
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
            btnNavHomeEditor.Location = new Point(14, 146);
            btnNavHomeEditor.Name = "btnNavHomeEditor";
            btnNavHomeEditor.Size = new Size(192, 42);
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
            btnNavLauncher.Location = new Point(14, 96);
            btnNavLauncher.Name = "btnNavLauncher";
            btnNavLauncher.Size = new Size(192, 42);
            btnNavLauncher.TabIndex = 2;
            btnNavLauncher.Text = "Başlatıcı";
            btnNavLauncher.TextAlign = ContentAlignment.MiddleLeft;
            // 
            // lblAppSub
            // 
            lblAppSub.BackColor = Color.Transparent;
            lblAppSub.Font = new Font("Segoe UI", 8.5F, FontStyle.Bold);
            lblAppSub.ForeColor = Color.FromArgb(29, 112, 245);
            lblAppSub.Location = new Point(0, 50);
            lblAppSub.Name = "lblAppSub";
            lblAppSub.Size = new Size(220, 18);
            lblAppSub.TabIndex = 1;
            lblAppSub.Text = "S T U D I O";
            lblAppSub.TextAlign = ContentAlignment.MiddleCenter;
            // 
            // lblAppLogo
            // 
            lblAppLogo.BackColor = Color.Transparent;
            lblAppLogo.Font = new Font("Segoe UI", 14.5F, FontStyle.Bold);
            lblAppLogo.ForeColor = Color.FromArgb(243, 244, 246);
            lblAppLogo.Location = new Point(0, 22);
            lblAppLogo.Name = "lblAppLogo";
            lblAppLogo.Size = new Size(220, 28);
            lblAppLogo.TabIndex = 0;
            lblAppLogo.Text = "SirinduzDeck";
            lblAppLogo.TextAlign = ContentAlignment.MiddleCenter;
            // 
            // pnlTopBar
            // 
            pnlTopBar.BackColor = Color.FromArgb(15, 17, 23);
            pnlTopBar.Controls.Add(btnRefreshDevices);
            pnlTopBar.Controls.Add(pnlDeviceBox);
            pnlTopBar.Controls.Add(lblDeviceLabel);
            pnlTopBar.Controls.Add(lblPageTitle);
            pnlTopBar.Dock = DockStyle.Top;
            pnlTopBar.Location = new Point(220, 0);
            pnlTopBar.Name = "pnlTopBar";
            pnlTopBar.Size = new Size(944, 64);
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
            btnRefreshDevices.Location = new Point(888, 15);
            btnRefreshDevices.Name = "btnRefreshDevices";
            btnRefreshDevices.Size = new Size(36, 34);
            btnRefreshDevices.TabIndex = 3;
            btnRefreshDevices.Text = "↻";
            // 
            // pnlDeviceBox
            // 
            pnlDeviceBox.Anchor = System.Windows.Forms.AnchorStyles.Top | System.Windows.Forms.AnchorStyles.Right;
            pnlDeviceBox.BackColor = System.Drawing.Color.Transparent;
            pnlDeviceBox.BorderColor = System.Drawing.Color.FromArgb(42, 47, 62);
            pnlDeviceBox.BorderRadius = 9;
            pnlDeviceBox.BorderThickness = 1;
            pnlDeviceBox.Controls.Add(lblActiveDevice);
            pnlDeviceBox.Controls.Add(lblDeviceDot);
            pnlDeviceBox.FillColor = System.Drawing.Color.FromArgb(25, 28, 38);
            pnlDeviceBox.Location = new System.Drawing.Point(718, 15);
            pnlDeviceBox.Name = "pnlDeviceBox";
            pnlDeviceBox.Padding = new System.Windows.Forms.Padding(10, 0, 10, 0);
            pnlDeviceBox.Size = new System.Drawing.Size(160, 34);
            pnlDeviceBox.TabIndex = 2;

            lblDeviceDot.BackColor = System.Drawing.Color.Transparent;
            lblDeviceDot.Dock = System.Windows.Forms.DockStyle.Left;
            lblDeviceDot.Font = new System.Drawing.Font("Segoe UI", 10F);
            lblDeviceDot.ForeColor = System.Drawing.Color.FromArgb(148, 156, 172);
            lblDeviceDot.Name = "lblDeviceDot";
            lblDeviceDot.Size = new System.Drawing.Size(18, 34);
            lblDeviceDot.TabIndex = 0;
            lblDeviceDot.Text = "●";
            lblDeviceDot.TextAlign = System.Drawing.ContentAlignment.MiddleLeft;

            lblActiveDevice.AutoEllipsis = true;
            lblActiveDevice.BackColor = System.Drawing.Color.Transparent;
            lblActiveDevice.Dock = System.Windows.Forms.DockStyle.Fill;
            lblActiveDevice.Font = new System.Drawing.Font("Segoe UI", 9.5F);
            lblActiveDevice.ForeColor = System.Drawing.Color.FromArgb(243, 244, 246);
            lblActiveDevice.Name = "lblActiveDevice";
            lblActiveDevice.TabIndex = 1;
            lblActiveDevice.Text = "Cihaz Bekleniyor...";
            lblActiveDevice.TextAlign = System.Drawing.ContentAlignment.MiddleLeft;
            // 
            // lblDeviceLabel
            // 
            lblDeviceLabel.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            lblDeviceLabel.AutoSize = true;
            lblDeviceLabel.BackColor = Color.Transparent;
            lblDeviceLabel.Font = new Font("Segoe UI", 9.5F);
            lblDeviceLabel.ForeColor = Color.FromArgb(148, 156, 172);
            lblDeviceLabel.Location = new Point(634, 22);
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
            pnlContent.Location = new Point(220, 64);
            pnlContent.Name = "pnlContent";
            pnlContent.Padding = new Padding(22, 18, 22, 20);
            pnlContent.Size = new Size(944, 617);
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
            MinimumSize = new Size(1000, 640);
            Name = "MainForm";
            StartPosition = FormStartPosition.CenterScreen;
            Text = "SirinduzDeck Studio";
            pnlSidebar.ResumeLayout(false);
            pnlSidebarStatus.ResumeLayout(false);
            pnlSidebarStatus.PerformLayout();
            pnlTopBar.ResumeLayout(false);
            pnlTopBar.PerformLayout();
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
        private System.Windows.Forms.Label lblAppSub = null!;
        private System.Windows.Forms.Label lblAppLogo = null!;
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
    }
}
