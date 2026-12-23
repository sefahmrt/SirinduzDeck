using System.Xml.Linq;

namespace SirinduzDeckStudio.Views
{
    partial class SettingsView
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
            pnlPathsCard = new SirinduzDeckStudio.Controls.RadiusPanel();
            btnBrowseServer = new SirinduzDeckStudio.Controls.RadiusButton();
            txtServerPath = new SirinduzDeckStudio.Controls.RadiusTextBox();
            lblServer = new System.Windows.Forms.Label();
            btnBrowseMobile = new SirinduzDeckStudio.Controls.RadiusButton();
            txtMobilePath = new SirinduzDeckStudio.Controls.RadiusTextBox();
            lblMobile = new System.Windows.Forms.Label();
            lblPathsHeader = new System.Windows.Forms.Label();
            pnlGeneralCard = new SirinduzDeckStudio.Controls.RadiusPanel();
            chkStartWithWindows = new SirinduzDeckStudio.Controls.DarkCheckBox();
            chkMinimizeToTray = new SirinduzDeckStudio.Controls.DarkCheckBox();
            chkAutoStartServer = new SirinduzDeckStudio.Controls.DarkCheckBox();
            chkDevMode = new SirinduzDeckStudio.Controls.DarkCheckBox();
            numServerPort = new System.Windows.Forms.NumericUpDown();
            lblPort = new System.Windows.Forms.Label();
            lblGeneralHeader = new System.Windows.Forms.Label();
            btnSaveSettings = new SirinduzDeckStudio.Controls.RadiusButton();
            lblSettingsStatus = new System.Windows.Forms.Label();
            pnlPathsCard.SuspendLayout();
            pnlGeneralCard.SuspendLayout();
            ((System.ComponentModel.ISupportInitialize)numServerPort).BeginInit();
            SuspendLayout();

            pnlPathsCard.Anchor = System.Windows.Forms.AnchorStyles.Top | System.Windows.Forms.AnchorStyles.Left | System.Windows.Forms.AnchorStyles.Right;
            pnlPathsCard.BackColor = System.Drawing.Color.Transparent;
            pnlPathsCard.BorderColor = System.Drawing.Color.FromArgb(42, 47, 62);
            pnlPathsCard.BorderRadius = 14;
            pnlPathsCard.BorderThickness = 1;
            pnlPathsCard.Controls.Add(btnBrowseServer);
            pnlPathsCard.Controls.Add(txtServerPath);
            pnlPathsCard.Controls.Add(lblServer);
            pnlPathsCard.Controls.Add(btnBrowseMobile);
            pnlPathsCard.Controls.Add(txtMobilePath);
            pnlPathsCard.Controls.Add(lblMobile);
            pnlPathsCard.Controls.Add(lblPathsHeader);
            pnlPathsCard.FillColor = System.Drawing.Color.FromArgb(25, 28, 38);
            pnlPathsCard.Location = new System.Drawing.Point(0, 0);
            pnlPathsCard.Name = "pnlPathsCard";
            pnlPathsCard.Size = new System.Drawing.Size(880, 196);
            pnlPathsCard.TabIndex = 0;

            btnBrowseServer.Anchor = System.Windows.Forms.AnchorStyles.Top | System.Windows.Forms.AnchorStyles.Right;
            btnBrowseServer.BackColor = System.Drawing.Color.Transparent;
            btnBrowseServer.BorderColor = System.Drawing.Color.FromArgb(42, 47, 62);
            btnBrowseServer.BorderRadius = 9;
            btnBrowseServer.Cursor = System.Windows.Forms.Cursors.Hand;
            btnBrowseServer.FillColor = System.Drawing.Color.FromArgb(34, 38, 52);
            btnBrowseServer.Font = new System.Drawing.Font("Segoe UI", 9.5F);
            btnBrowseServer.ForeColor = System.Drawing.Color.FromArgb(243, 244, 246);
            btnBrowseServer.HoverColor = System.Drawing.Color.FromArgb(46, 51, 69);
            btnBrowseServer.Location = new System.Drawing.Point(756, 142);
            btnBrowseServer.Name = "btnBrowseServer";
            btnBrowseServer.Size = new System.Drawing.Size(104, 36);
            btnBrowseServer.TabIndex = 6;
            btnBrowseServer.Text = "Gözat...";

            txtServerPath.Anchor = System.Windows.Forms.AnchorStyles.Top | System.Windows.Forms.AnchorStyles.Left | System.Windows.Forms.AnchorStyles.Right;
            txtServerPath.BackColor = System.Drawing.Color.Transparent;
            txtServerPath.BorderColor = System.Drawing.Color.FromArgb(42, 47, 62);
            txtServerPath.BorderRadius = 9;
            txtServerPath.BorderThickness = 1;
            txtServerPath.FillColor = System.Drawing.Color.FromArgb(11, 13, 18);
            txtServerPath.InputText = "";
            txtServerPath.Location = new System.Drawing.Point(20, 142);
            txtServerPath.Name = "txtServerPath";
            txtServerPath.Padding = new System.Windows.Forms.Padding(10, 8, 10, 6);
            txtServerPath.Size = new System.Drawing.Size(724, 36);
            txtServerPath.TabIndex = 5;

            lblServer.AutoSize = true;
            lblServer.BackColor = System.Drawing.Color.Transparent;
            lblServer.Font = new System.Drawing.Font("Segoe UI", 9F);
            lblServer.ForeColor = System.Drawing.Color.FromArgb(148, 156, 172);
            lblServer.Location = new System.Drawing.Point(20, 120);
            lblServer.Name = "lblServer";
            lblServer.Size = new System.Drawing.Size(203, 15);
            lblServer.TabIndex = 4;
            lblServer.Text = "Sunucu Klasörü (SirinduzDeckServer)";

            btnBrowseMobile.Anchor = System.Windows.Forms.AnchorStyles.Top | System.Windows.Forms.AnchorStyles.Right;
            btnBrowseMobile.BackColor = System.Drawing.Color.Transparent;
            btnBrowseMobile.BorderColor = System.Drawing.Color.FromArgb(42, 47, 62);
            btnBrowseMobile.BorderRadius = 9;
            btnBrowseMobile.Cursor = System.Windows.Forms.Cursors.Hand;
            btnBrowseMobile.FillColor = System.Drawing.Color.FromArgb(34, 38, 52);
            btnBrowseMobile.Font = new System.Drawing.Font("Segoe UI", 9.5F);
            btnBrowseMobile.ForeColor = System.Drawing.Color.FromArgb(243, 244, 246);
            btnBrowseMobile.HoverColor = System.Drawing.Color.FromArgb(46, 51, 69);
            btnBrowseMobile.Location = new System.Drawing.Point(756, 74);
            btnBrowseMobile.Name = "btnBrowseMobile";
            btnBrowseMobile.Size = new System.Drawing.Size(104, 36);
            btnBrowseMobile.TabIndex = 3;
            btnBrowseMobile.Text = "Gözat...";

            txtMobilePath.Anchor = System.Windows.Forms.AnchorStyles.Top | System.Windows.Forms.AnchorStyles.Left | System.Windows.Forms.AnchorStyles.Right;
            txtMobilePath.BackColor = System.Drawing.Color.Transparent;
            txtMobilePath.BorderColor = System.Drawing.Color.FromArgb(42, 47, 62);
            txtMobilePath.BorderRadius = 9;
            txtMobilePath.BorderThickness = 1;
            txtMobilePath.FillColor = System.Drawing.Color.FromArgb(11, 13, 18);
            txtMobilePath.InputText = "";
            txtMobilePath.Location = new System.Drawing.Point(20, 74);
            txtMobilePath.Name = "txtMobilePath";
            txtMobilePath.Padding = new System.Windows.Forms.Padding(10, 8, 10, 6);
            txtMobilePath.Size = new System.Drawing.Size(724, 36);
            txtMobilePath.TabIndex = 2;

            lblMobile.AutoSize = true;
            lblMobile.BackColor = System.Drawing.Color.Transparent;
            lblMobile.Font = new System.Drawing.Font("Segoe UI", 9F);
            lblMobile.ForeColor = System.Drawing.Color.FromArgb(148, 156, 172);
            lblMobile.Location = new System.Drawing.Point(20, 52);
            lblMobile.Name = "lblMobile";
            lblMobile.Size = new System.Drawing.Size(156, 15);
            lblMobile.TabIndex = 1;
            lblMobile.Text = "Mobil Proje Klasörü (Expo)";

            lblPathsHeader.AutoSize = true;
            lblPathsHeader.BackColor = System.Drawing.Color.Transparent;
            lblPathsHeader.Font = new System.Drawing.Font("Segoe UI Semibold", 11.5F);
            lblPathsHeader.ForeColor = System.Drawing.Color.FromArgb(243, 244, 246);
            lblPathsHeader.Location = new System.Drawing.Point(20, 16);
            lblPathsHeader.Name = "lblPathsHeader";
            lblPathsHeader.Size = new System.Drawing.Size(124, 21);
            lblPathsHeader.TabIndex = 0;
            lblPathsHeader.Text = "Proje Klasörleri";

            pnlGeneralCard.Anchor = System.Windows.Forms.AnchorStyles.Top | System.Windows.Forms.AnchorStyles.Left | System.Windows.Forms.AnchorStyles.Right;
            pnlGeneralCard.BackColor = System.Drawing.Color.Transparent;
            pnlGeneralCard.BorderColor = System.Drawing.Color.FromArgb(42, 47, 62);
            pnlGeneralCard.BorderRadius = 14;
            pnlGeneralCard.BorderThickness = 1;
            pnlGeneralCard.Controls.Add(chkStartWithWindows);
            pnlGeneralCard.Controls.Add(chkMinimizeToTray);
            pnlGeneralCard.Controls.Add(chkAutoStartServer);
            pnlGeneralCard.Controls.Add(chkDevMode);
            pnlGeneralCard.Controls.Add(numServerPort);
            pnlGeneralCard.Controls.Add(lblPort);
            pnlGeneralCard.Controls.Add(lblGeneralHeader);
            pnlGeneralCard.FillColor = System.Drawing.Color.FromArgb(25, 28, 38);
            pnlGeneralCard.Location = new System.Drawing.Point(0, 212);
            pnlGeneralCard.Name = "pnlGeneralCard";
            pnlGeneralCard.Size = new System.Drawing.Size(880, 224);
            pnlGeneralCard.TabIndex = 1;

            chkStartWithWindows.BackColor = System.Drawing.Color.Transparent;
            chkStartWithWindows.Checked = false;
            chkStartWithWindows.Cursor = System.Windows.Forms.Cursors.Hand;
            chkStartWithWindows.Font = new System.Drawing.Font("Segoe UI", 9.5F);
            chkStartWithWindows.ForeColor = System.Drawing.Color.FromArgb(243, 244, 246);
            chkStartWithWindows.Location = new System.Drawing.Point(20, 190);
            chkStartWithWindows.Name = "chkStartWithWindows";
            chkStartWithWindows.Size = new System.Drawing.Size(520, 26);
            chkStartWithWindows.TabIndex = 6;
            chkStartWithWindows.Text = "Windows ile otomatik başlat";

            chkMinimizeToTray.BackColor = System.Drawing.Color.Transparent;
            chkMinimizeToTray.Checked = true;
            chkMinimizeToTray.Cursor = System.Windows.Forms.Cursors.Hand;
            chkMinimizeToTray.Font = new System.Drawing.Font("Segoe UI", 9.5F);
            chkMinimizeToTray.ForeColor = System.Drawing.Color.FromArgb(243, 244, 246);
            chkMinimizeToTray.Location = new System.Drawing.Point(20, 158);
            chkMinimizeToTray.Name = "chkMinimizeToTray";
            chkMinimizeToTray.Size = new System.Drawing.Size(520, 26);
            chkMinimizeToTray.TabIndex = 5;
            chkMinimizeToTray.Text = "Pencere kapatılınca sistem tepsisine küçült";

            chkAutoStartServer.BackColor = System.Drawing.Color.Transparent;
            chkAutoStartServer.Checked = false;
            chkAutoStartServer.Cursor = System.Windows.Forms.Cursors.Hand;
            chkAutoStartServer.Font = new System.Drawing.Font("Segoe UI", 9.5F);
            chkAutoStartServer.ForeColor = System.Drawing.Color.FromArgb(243, 244, 246);
            chkAutoStartServer.Location = new System.Drawing.Point(20, 126);
            chkAutoStartServer.Name = "chkAutoStartServer";
            chkAutoStartServer.Size = new System.Drawing.Size(520, 26);
            chkAutoStartServer.TabIndex = 4;
            chkAutoStartServer.Text = "Studio açıldığında Node.js sunucusunu otomatik başlat";

            chkDevMode.BackColor = System.Drawing.Color.Transparent;
            chkDevMode.Checked = true;
            chkDevMode.Cursor = System.Windows.Forms.Cursors.Hand;
            chkDevMode.Font = new System.Drawing.Font("Segoe UI", 9.5F);
            chkDevMode.ForeColor = System.Drawing.Color.FromArgb(243, 244, 246);
            chkDevMode.Location = new System.Drawing.Point(20, 94);
            chkDevMode.Name = "chkDevMode";
            chkDevMode.Size = new System.Drawing.Size(520, 26);
            chkDevMode.TabIndex = 3;
            chkDevMode.Text = "Geliştirici Modu (Expo geliştirme kartını ve loglarını göster)";

            numServerPort.BackColor = System.Drawing.Color.FromArgb(11, 13, 18);
            numServerPort.BorderStyle = System.Windows.Forms.BorderStyle.FixedSingle;
            numServerPort.Font = new System.Drawing.Font("Segoe UI", 9.5F);
            numServerPort.ForeColor = System.Drawing.Color.FromArgb(243, 244, 246);
            numServerPort.Location = new System.Drawing.Point(125, 53);
            numServerPort.Maximum = new decimal(new int[] { 65535, 0, 0, 0 });
            numServerPort.Minimum = new decimal(new int[] { 1024, 0, 0, 0 });
            numServerPort.Name = "numServerPort";
            numServerPort.Size = new System.Drawing.Size(96, 25);
            numServerPort.TabIndex = 2;
            numServerPort.Value = new decimal(new int[] { 3000, 0, 0, 0 });

            lblPort.AutoSize = true;
            lblPort.BackColor = System.Drawing.Color.Transparent;
            lblPort.Font = new System.Drawing.Font("Segoe UI", 9.5F);
            lblPort.ForeColor = System.Drawing.Color.FromArgb(148, 156, 172);
            lblPort.Location = new System.Drawing.Point(20, 56);
            lblPort.Name = "lblPort";
            lblPort.Size = new System.Drawing.Size(91, 17);
            lblPort.TabIndex = 1;
            lblPort.Text = "Sunucu Portu:";

            lblGeneralHeader.AutoSize = true;
            lblGeneralHeader.BackColor = System.Drawing.Color.Transparent;
            lblGeneralHeader.Font = new System.Drawing.Font("Segoe UI Semibold", 11.5F);
            lblGeneralHeader.ForeColor = System.Drawing.Color.FromArgb(243, 244, 246);
            lblGeneralHeader.Location = new System.Drawing.Point(20, 16);
            lblGeneralHeader.Name = "lblGeneralHeader";
            lblGeneralHeader.Size = new System.Drawing.Size(217, 21);
            lblGeneralHeader.TabIndex = 0;
            lblGeneralHeader.Text = "Genel ve Başlangıç Ayarları";

            btnSaveSettings.BackColor = System.Drawing.Color.Transparent;
            btnSaveSettings.BorderColor = System.Drawing.Color.Transparent;
            btnSaveSettings.BorderRadius = 10;
            btnSaveSettings.Cursor = System.Windows.Forms.Cursors.Hand;
            btnSaveSettings.FillColor = System.Drawing.Color.FromArgb(29, 112, 245);
            btnSaveSettings.Font = new System.Drawing.Font("Segoe UI Semibold", 9.5F);
            btnSaveSettings.ForeColor = System.Drawing.Color.FromArgb(243, 244, 246);
            btnSaveSettings.HoverColor = System.Drawing.Color.FromArgb(49, 128, 255);
            btnSaveSettings.Location = new System.Drawing.Point(0, 452);
            btnSaveSettings.Name = "btnSaveSettings";
            btnSaveSettings.Size = new System.Drawing.Size(165, 40);
            btnSaveSettings.TabIndex = 2;
            btnSaveSettings.Text = "Ayarları Kaydet";

            lblSettingsStatus.AutoSize = true;
            lblSettingsStatus.BackColor = System.Drawing.Color.Transparent;
            lblSettingsStatus.Font = new System.Drawing.Font("Segoe UI", 9.5F);
            lblSettingsStatus.ForeColor = System.Drawing.Color.FromArgb(34, 197, 94);
            lblSettingsStatus.Location = new System.Drawing.Point(182, 463);
            lblSettingsStatus.Name = "lblSettingsStatus";
            lblSettingsStatus.Size = new System.Drawing.Size(0, 17);
            lblSettingsStatus.TabIndex = 3;

            AutoScaleDimensions = new System.Drawing.SizeF(7F, 15F);
            AutoScaleMode = System.Windows.Forms.AutoScaleMode.Font;
            AutoScroll = true;
            BackColor = System.Drawing.Color.FromArgb(15, 17, 23);
            Controls.Add(lblSettingsStatus);
            Controls.Add(btnSaveSettings);
            Controls.Add(pnlGeneralCard);
            Controls.Add(pnlPathsCard);
            Name = "SettingsView";
            Size = new System.Drawing.Size(900, 580);
            pnlPathsCard.ResumeLayout(false);
            pnlPathsCard.PerformLayout();
            pnlGeneralCard.ResumeLayout(false);
            pnlGeneralCard.PerformLayout();
            ((System.ComponentModel.ISupportInitialize)numServerPort).EndInit();
            ResumeLayout(false);
            PerformLayout();
        }

        private SirinduzDeckStudio.Controls.RadiusPanel pnlPathsCard = null!;
        internal SirinduzDeckStudio.Controls.RadiusButton btnBrowseServer = null!;
        internal SirinduzDeckStudio.Controls.RadiusTextBox txtServerPath = null!;
        private System.Windows.Forms.Label lblServer = null!;
        internal SirinduzDeckStudio.Controls.RadiusButton btnBrowseMobile = null!;
        internal SirinduzDeckStudio.Controls.RadiusTextBox txtMobilePath = null!;
        private System.Windows.Forms.Label lblMobile = null!;
        private System.Windows.Forms.Label lblPathsHeader = null!;
        private SirinduzDeckStudio.Controls.RadiusPanel pnlGeneralCard = null!;
        internal SirinduzDeckStudio.Controls.DarkCheckBox chkStartWithWindows = null!;
        internal SirinduzDeckStudio.Controls.DarkCheckBox chkMinimizeToTray = null!;
        internal SirinduzDeckStudio.Controls.DarkCheckBox chkAutoStartServer = null!;
        internal SirinduzDeckStudio.Controls.DarkCheckBox chkDevMode = null!;
        internal System.Windows.Forms.NumericUpDown numServerPort = null!;
        private System.Windows.Forms.Label lblPort = null!;
        private System.Windows.Forms.Label lblGeneralHeader = null!;
        internal SirinduzDeckStudio.Controls.RadiusButton btnSaveSettings = null!;
        internal System.Windows.Forms.Label lblSettingsStatus = null!;
    }
}
