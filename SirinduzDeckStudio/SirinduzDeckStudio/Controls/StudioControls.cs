using System.ComponentModel;
using System.Drawing.Drawing2D;

namespace SirinduzDeckStudio.Controls
{
    public static class Theme
    {
        public static readonly Color BgMain = Color.FromArgb(15, 17, 23);
        public static readonly Color BgSidebar = Color.FromArgb(21, 24, 33);
        public static readonly Color BgCard = Color.FromArgb(25, 28, 38);
        public static readonly Color BgConsole = Color.FromArgb(11, 13, 18);
        public static readonly Color BgSecondary = Color.FromArgb(34, 38, 52);
        public static readonly Color BgSecondaryHover = Color.FromArgb(46, 51, 69);
        public static readonly Color Border = Color.FromArgb(42, 47, 62);
        public static readonly Color Blue = Color.FromArgb(29, 112, 245);
        public static readonly Color BlueHover = Color.FromArgb(49, 128, 255);
        public static readonly Color Green = Color.FromArgb(22, 163, 74);
        public static readonly Color GreenHover = Color.FromArgb(34, 185, 89);
        public static readonly Color Red = Color.FromArgb(220, 38, 38);
        public static readonly Color RedHover = Color.FromArgb(239, 68, 68);
        public static readonly Color PillGreenBg = Color.FromArgb(19, 46, 35);
        public static readonly Color PillGreenText = Color.FromArgb(34, 197, 94);
        public static readonly Color PillRedBg = Color.FromArgb(51, 27, 34);
        public static readonly Color PillRedText = Color.FromArgb(239, 68, 68);
        public static readonly Color TextPrimary = Color.FromArgb(243, 244, 246);
        public static readonly Color TextMuted = Color.FromArgb(148, 156, 172);

        public static GraphicsPath CreateRoundRect(Rectangle rect, int radius)
        {
            GraphicsPath path = new GraphicsPath();
            int r = Math.Max(1, Math.Min(radius, Math.Min(rect.Width, rect.Height) / 2));
            int d = r * 2;
            path.AddArc(rect.X, rect.Y, d, d, 180, 90);
            path.AddArc(rect.Right - d, rect.Y, d, d, 270, 90);
            path.AddArc(rect.Right - d, rect.Bottom - d, d, d, 0, 90);
            path.AddArc(rect.X, rect.Bottom - d, d, d, 90, 90);
            path.CloseFigure();
            return path;
        }
    }

    public class RadiusPanel : Panel
    {
        private int _radius = 14;
        private Color _fillColor = Theme.BgCard;
        private Color _borderColor = Theme.Border;
        private int _borderThickness = 1;

        public RadiusPanel()
        {
            SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw | ControlStyles.SupportsTransparentBackColor, true);
            DoubleBuffered = true;
            BackColor = Color.Transparent;
        }

        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        [DefaultValue(14)]
        public int BorderRadius
        {
            get => _radius;
            set { _radius = value; Invalidate(); }
        }

        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        public Color FillColor
        {
            get => _fillColor;
            set { _fillColor = value; Invalidate(); }
        }

        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        public Color BorderColor
        {
            get => _borderColor;
            set { _borderColor = value; Invalidate(); }
        }

        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        [DefaultValue(1)]
        public int BorderThickness
        {
            get => _borderThickness;
            set { _borderThickness = value; Invalidate(); }
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            Rectangle rect = new Rectangle(0, 0, Width - 1, Height - 1);
            if (rect.Width <= 0 || rect.Height <= 0) return;

            using GraphicsPath path = Theme.CreateRoundRect(rect, _radius);
            using SolidBrush brush = new SolidBrush(_fillColor);
            e.Graphics.FillPath(brush, path);

            if (_borderThickness > 0)
            {
                using Pen pen = new Pen(_borderColor, _borderThickness);
                e.Graphics.DrawPath(pen, path);
            }
        }
    }

    public class RadiusButton : Control
    {
        private int _radius = 10;
        private Color _fillColor = Theme.BgSecondary;
        private Color _hoverColor = Theme.BgSecondaryHover;
        private Color _borderColor = Color.Transparent;
        private ContentAlignment _textAlign = ContentAlignment.MiddleCenter;
        private bool _isHovered;
        private bool _isPressed;

        public RadiusButton()
        {
            SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw | ControlStyles.SupportsTransparentBackColor, true);
            DoubleBuffered = true;
            Cursor = Cursors.Hand;
            ForeColor = Theme.TextPrimary;
            Font = new Font("Segoe UI", 9.5f, FontStyle.Regular);
            Size = new Size(100, 38);
            BackColor = Color.Transparent;
        }

        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        [DefaultValue(10)]
        public int BorderRadius
        {
            get => _radius;
            set { _radius = value; Invalidate(); }
        }

        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        public Color FillColor
        {
            get => _fillColor;
            set { _fillColor = value; Invalidate(); }
        }

        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        public Color HoverColor
        {
            get => _hoverColor;
            set { _hoverColor = value; Invalidate(); }
        }

        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        public Color BorderColor
        {
            get => _borderColor;
            set { _borderColor = value; Invalidate(); }
        }

        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        [DefaultValue(ContentAlignment.MiddleCenter)]
        public ContentAlignment TextAlign
        {
            get => _textAlign;
            set { _textAlign = value; Invalidate(); }
        }

        protected override void OnMouseEnter(EventArgs e)
        {
            _isHovered = true;
            Invalidate();
            base.OnMouseEnter(e);
        }

        protected override void OnMouseLeave(EventArgs e)
        {
            _isHovered = false;
            _isPressed = false;
            Invalidate();
            base.OnMouseLeave(e);
        }

        protected override void OnMouseDown(MouseEventArgs e)
        {
            if (e.Button == MouseButtons.Left)
            {
                _isPressed = true;
                Invalidate();
            }
            base.OnMouseDown(e);
        }

        protected override void OnMouseUp(MouseEventArgs e)
        {
            _isPressed = false;
            Invalidate();
            base.OnMouseUp(e);
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            Rectangle rect = new Rectangle(0, 0, Width - 1, Height - 1);
            if (rect.Width <= 0 || rect.Height <= 0) return;

            Color bg = !Enabled
                ? Color.FromArgb(100, _fillColor)
                : _isPressed
                    ? ControlPaint.Dark(_fillColor, 0.08f)
                    : _isHovered
                        ? _hoverColor
                        : _fillColor;

            using GraphicsPath path = Theme.CreateRoundRect(rect, _radius);
            if (bg.A > 0)
            {
                using SolidBrush brush = new SolidBrush(bg);
                e.Graphics.FillPath(brush, path);
            }

            if (_borderColor.A > 0)
            {
                using Pen pen = new Pen(_borderColor, 1);
                e.Graphics.DrawPath(pen, path);
            }

            TextFormatFlags flags = TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis;
            flags |= _textAlign == ContentAlignment.MiddleLeft
                ? TextFormatFlags.Left
                : TextFormatFlags.HorizontalCenter;

            Rectangle textRect = _textAlign == ContentAlignment.MiddleLeft
                ? new Rectangle(14, 0, Width - 22, Height)
                : new Rectangle(4, 0, Width - 8, Height);

            Color textColor = Enabled ? ForeColor : Color.FromArgb(110, ForeColor);
            TextRenderer.DrawText(e.Graphics, Text, Font, textRect, textColor, flags);
        }
    }

    public class StatusPill : Control
    {
        private bool _isActive;

        public StatusPill()
        {
            SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw | ControlStyles.SupportsTransparentBackColor, true);
            DoubleBuffered = true;
            Font = new Font("Segoe UI", 8.5f, FontStyle.Bold);
            Size = new Size(102, 26);
            BackColor = Color.Transparent;
            Text = "Durduruldu";
        }

        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        [DefaultValue(false)]
        public bool IsActive
        {
            get => _isActive;
            set
            {
                _isActive = value;
                Text = value ? "Çalışıyor" : "Durduruldu";
                Invalidate();
            }
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            Rectangle rect = new Rectangle(0, 0, Width - 1, Height - 1);
            if (rect.Width <= 0 || rect.Height <= 0) return;

            Color bg = _isActive ? Theme.PillGreenBg : Theme.PillRedBg;
            Color fg = _isActive ? Theme.PillGreenText : Theme.PillRedText;

            using GraphicsPath path = Theme.CreateRoundRect(rect, Height / 2);
            using SolidBrush bgBrush = new SolidBrush(bg);
            e.Graphics.FillPath(bgBrush, path);

            using SolidBrush dotBrush = new SolidBrush(fg);
            e.Graphics.FillEllipse(dotBrush, 10, (Height - 7) / 2, 7, 7);

            Rectangle textRect = new Rectangle(21, 0, Width - 26, Height);
            TextRenderer.DrawText(e.Graphics, Text, Font, textRect, fg, TextFormatFlags.Left | TextFormatFlags.VerticalCenter);
        }
    }

    public class DarkCheckBox : Control
    {
        private bool _checked = true;

        public event EventHandler? CheckedChanged;

        public DarkCheckBox()
        {
            SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw | ControlStyles.SupportsTransparentBackColor, true);
            DoubleBuffered = true;
            Cursor = Cursors.Hand;
            ForeColor = Theme.TextPrimary;
            Font = new Font("Segoe UI", 9.5f, FontStyle.Regular);
            Size = new Size(220, 26);
            BackColor = Color.Transparent;
        }

        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        [DefaultValue(true)]
        public bool Checked
        {
            get => _checked;
            set
            {
                if (_checked == value) return;
                _checked = value;
                Invalidate();
                CheckedChanged?.Invoke(this, EventArgs.Empty);
            }
        }

        protected override void OnClick(EventArgs e)
        {
            Checked = !Checked;
            base.OnClick(e);
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            int boxSize = 18;
            int y = (Height - boxSize) / 2;
            Rectangle boxRect = new Rectangle(0, y, boxSize, boxSize);

            using GraphicsPath path = Theme.CreateRoundRect(boxRect, 5);
            using SolidBrush fill = new SolidBrush(_checked ? Theme.Blue : Theme.BgSecondary);
            e.Graphics.FillPath(fill, path);

            using Pen border = new Pen(_checked ? Theme.Blue : Theme.Border, 1);
            e.Graphics.DrawPath(border, path);

            if (_checked)
            {
                using Pen checkPen = new Pen(Color.White, 2f) { StartCap = LineCap.Round, EndCap = LineCap.Round };
                e.Graphics.DrawLines(checkPen, new Point[]
                {
                    new Point(boxRect.X + 4, boxRect.Y + 9),
                    new Point(boxRect.X + 8, boxRect.Y + 13),
                    new Point(boxRect.X + 14, boxRect.Y + 5)
                });
            }

            Rectangle textRect = new Rectangle(boxSize + 10, 0, Width - boxSize - 10, Height);
            TextRenderer.DrawText(e.Graphics, Text, Font, textRect, ForeColor, TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis);
        }
    }

    public class RadiusTextBox : RadiusPanel
    {
        private readonly TextBox _innerBox;

        public RadiusTextBox()
        {
            BorderRadius = 9;
            FillColor = Theme.BgConsole;
            BorderColor = Theme.Border;
            Height = 36;
            Padding = new Padding(10, 8, 10, 6);

            _innerBox = new TextBox
            {
                BorderStyle = BorderStyle.None,
                BackColor = Theme.BgConsole,
                ForeColor = Theme.TextPrimary,
                Font = new Font("Segoe UI", 9.5f),
                Dock = DockStyle.Fill
            };

            Controls.Add(_innerBox);
        }

        [Browsable(false)]
        [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
        public TextBox InnerBox => _innerBox;

        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        [DefaultValue("")]
        public string InputText
        {
            get => _innerBox.Text;
            set => _innerBox.Text = value;
        }
    }
}
