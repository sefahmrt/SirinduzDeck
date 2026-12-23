namespace SirinduzDeckStudio.Views
{
    partial class MacroStudioView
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
            pnlCard = new SirinduzDeckStudio.Controls.RadiusPanel();
            lblSubtitle = new System.Windows.Forms.Label();
            lblTitle = new System.Windows.Forms.Label();
            pnlCard.SuspendLayout();
            SuspendLayout();

            pnlCard.BackColor = System.Drawing.Color.Transparent;
            pnlCard.BorderColor = System.Drawing.Color.FromArgb(42, 47, 62);
            pnlCard.BorderRadius = 14;
            pnlCard.BorderThickness = 1;
            pnlCard.Controls.Add(lblSubtitle);
            pnlCard.Controls.Add(lblTitle);
            pnlCard.Dock = System.Windows.Forms.DockStyle.Fill;
            pnlCard.FillColor = System.Drawing.Color.FromArgb(25, 28, 38);
            pnlCard.Location = new System.Drawing.Point(0, 0);
            pnlCard.Name = "pnlCard";
            pnlCard.Size = new System.Drawing.Size(900, 580);
            pnlCard.TabIndex = 0;

            lblSubtitle.Anchor = System.Windows.Forms.AnchorStyles.None;
            lblSubtitle.AutoSize = true;
            lblSubtitle.BackColor = System.Drawing.Color.Transparent;
            lblSubtitle.Font = new System.Drawing.Font("Segoe UI", 10F);
            lblSubtitle.ForeColor = System.Drawing.Color.FromArgb(148, 156, 172);
            lblSubtitle.Location = new System.Drawing.Point(224, 296);
            lblSubtitle.Name = "lblSubtitle";
            lblSubtitle.Size = new System.Drawing.Size(452, 19);
            lblSubtitle.TabIndex = 1;
            lblSubtitle.Text = "Seçili telefona özel makro oluşturmak için Faz 3'te WebView2 ile bağlanacak.";

            lblTitle.Anchor = System.Windows.Forms.AnchorStyles.None;
            lblTitle.AutoSize = true;
            lblTitle.BackColor = System.Drawing.Color.Transparent;
            lblTitle.Font = new System.Drawing.Font("Segoe UI Semibold", 14F);
            lblTitle.ForeColor = System.Drawing.Color.FromArgb(243, 244, 246);
            lblTitle.Location = new System.Drawing.Point(378, 260);
            lblTitle.Name = "lblTitle";
            lblTitle.Size = new System.Drawing.Size(144, 25);
            lblTitle.TabIndex = 0;
            lblTitle.Text = "Makro Stüdyosu";

            AutoScaleDimensions = new System.Drawing.SizeF(7F, 15F);
            AutoScaleMode = System.Windows.Forms.AutoScaleMode.Font;
            BackColor = System.Drawing.Color.FromArgb(15, 17, 23);
            Controls.Add(pnlCard);
            Name = "MacroStudioView";
            Size = new System.Drawing.Size(900, 580);
            pnlCard.ResumeLayout(false);
            pnlCard.PerformLayout();
            ResumeLayout(false);
        }

        private SirinduzDeckStudio.Controls.RadiusPanel pnlCard = null!;
        private System.Windows.Forms.Label lblSubtitle = null!;
        private System.Windows.Forms.Label lblTitle = null!;
    }
}
