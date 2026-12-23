using System.ComponentModel;
using System.Diagnostics.CodeAnalysis;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Reflection;

namespace SirinduzDeckStudio.Controls
{
    public static class Theme
    {
        public static readonly Color BgMain = Color.FromArgb(11, 14, 22);
        public static readonly Color BgSidebar = Color.FromArgb(16, 20, 30);
        public static readonly Color BgCard = Color.FromArgb(24, 29, 43);
        public static readonly Color BgConsole = Color.FromArgb(11, 13, 18);
        public static readonly Color BgSecondary = Color.FromArgb(34, 38, 52);
        public static readonly Color BgSecondaryHover = Color.FromArgb(46, 51, 69);
        public static readonly Color Border = Color.FromArgb(42, 47, 62);
        public static readonly Color GlassBorder = Color.FromArgb(38, 255, 255, 255);
        public static readonly Color GlassRimTop = Color.FromArgb(90, 255, 255, 255);
        public static readonly Color GlassRimBottom = Color.FromArgb(20, 255, 255, 255);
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

        private static readonly PropertyInfo? DoubleBufferedProp = typeof(Control).GetProperty(
            "DoubleBuffered",
            BindingFlags.Instance | BindingFlags.NonPublic);

        private static Bitmap? _backdrop;
        private static readonly object BackdropLock = new();

        public static void EnableDoubleBuffer(Control? control)
        {
            if (control == null) return;
            DoubleBufferedProp?.SetValue(control, true, null);
        }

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

        public static void PaintAmbientBackdrop(Control control, Graphics g, bool glassPanelTint = false)
        {
            if (control.Width <= 0 || control.Height <= 0 || control.InvokeRequired) return;

            Form? form = control.FindForm();
            int ox = 0;
            int oy = 0;
            int rootW = control.Width;
            int rootH = control.Height;

            if (form != null && form.ClientSize.Width > 0 && form.ClientSize.Height > 0)
            {
                rootW = form.ClientSize.Width;
                rootH = form.ClientSize.Height;
                Control? cur = control;
                while (cur != null && cur != form)
                {
                    ox += cur.Left;
                    oy += cur.Top;
                    cur = cur.Parent;
                }
            }

            GraphicsState state = g.Save();
            g.SmoothingMode = SmoothingMode.HighSpeed;

            using (SolidBrush baseBrush = new SolidBrush(BgMain))
            {
                g.FillRectangle(baseBrush, 0, 0, control.Width, control.Height);
            }

            lock (BackdropLock)
            {
                g.DrawImageUnscaled(GetBackdrop(rootW, rootH), -ox, -oy);
            }

            if (glassPanelTint)
            {
                using SolidBrush tint = new SolidBrush(Color.FromArgb(148, 16, 20, 30));
                g.FillRectangle(tint, 0, 0, control.Width, control.Height);

                if (control.Height > 1)
                {
                    Rectangle sheenRect = new Rectangle(0, 0, control.Width, Math.Min(control.Height, 120));
                    using LinearGradientBrush sheen = new LinearGradientBrush(
                        sheenRect,
                        Color.FromArgb(20, 255, 255, 255),
                        Color.FromArgb(0, 255, 255, 255),
                        LinearGradientMode.Vertical);
                    g.FillRectangle(sheen, sheenRect);
                }
            }

            g.Restore(state);
        }

        private static Bitmap GetBackdrop(int width, int height)
        {
            width = (width + 63) / 64 * 64;
            height = (height + 63) / 64 * 64;
            if (_backdrop != null && _backdrop.Width == width && _backdrop.Height == height) return _backdrop;

            Bitmap next = new Bitmap(width, height, PixelFormat.Format32bppPArgb);
            using (Graphics g = Graphics.FromImage(next))
            {
                RenderBackdrop(g, width, height);
            }

            Bitmap? old = _backdrop;
            _backdrop = next;
            old?.Dispose();
            return _backdrop;
        }

        private static void RenderBackdrop(Graphics g, int width, int height)
        {
            g.SmoothingMode = SmoothingMode.HighSpeed;
            g.Clear(BgMain);
            DrawAmbientOrb(g, width * 0.14f, height * 0.12f, 560f, Color.FromArgb(46, 29, 112, 245));
            DrawAmbientOrb(g, width * 0.86f, height * 0.84f, 500f, Color.FromArgb(36, 6, 182, 212));
            DrawAmbientOrb(g, width * 0.52f, height * 0.48f, 440f, Color.FromArgb(24, 124, 58, 237));
        }

        private static void DrawAmbientOrb(Graphics g, float cx, float cy, float radius, Color centerColor)
        {
            if (radius <= 2f) return;
            RectangleF bounds = new RectangleF(cx - radius, cy - radius, radius * 2f, radius * 2f);
            using GraphicsPath gp = new GraphicsPath();
            gp.AddEllipse(bounds);
            using PathGradientBrush pgb = new PathGradientBrush(gp)
            {
                CenterPoint = new PointF(cx, cy),
                CenterColor = centerColor,
                SurroundColors = new[] { Color.FromArgb(0, centerColor.R, centerColor.G, centerColor.B) }
            };
            g.FillPath(pgb, gp);
        }

        public static void DrawFresnelRim(Graphics g, GraphicsPath path, Rectangle rect, Color topColor, Color bottomColor, float thickness = 1f)
        {
            if (rect.Width < 2 || rect.Height < 2) return;
            using LinearGradientBrush rimBrush = new LinearGradientBrush(
                rect,
                topColor,
                bottomColor,
                LinearGradientMode.Vertical);
            using Pen rimPen = new Pen(rimBrush, thickness);
            g.DrawPath(rimPen, path);
        }

        public static void DrawTopSpecularHighlight(Graphics g, GraphicsPath clipPath, Rectangle rect, int radius, int alpha)
        {
            if (rect.Width < 12 || rect.Height < 6 || alpha <= 0) return;
            GraphicsState state = g.Save();
            g.SetClip(clipPath, CombineMode.Intersect);
            int inset = Math.Max(4, Math.Min(radius, rect.Width / 4));
            Point p1 = new Point(rect.X + inset, rect.Y + 1);
            Point p2 = new Point(rect.Right - inset, rect.Y + 1);
            if (p2.X > p1.X)
            {
                using LinearGradientBrush lineBrush = new LinearGradientBrush(
                    new Point(p1.X, p1.Y),
                    new Point(p2.X, p2.Y),
                    Color.FromArgb(0, 255, 255, 255),
                    Color.FromArgb(0, 255, 255, 255));
                ColorBlend blend = new ColorBlend(4)
                {
                    Colors = new[]
                    {
                        Color.FromArgb(0, 255, 255, 255),
                        Color.FromArgb(alpha, 255, 255, 255),
                        Color.FromArgb(alpha, 255, 255, 255),
                        Color.FromArgb(0, 255, 255, 255)
                    },
                    Positions = new[] { 0f, 0.18f, 0.82f, 1f }
                };
                lineBrush.InterpolationColors = blend;
                using Pen pen = new Pen(lineBrush, 1.15f);
                g.DrawLine(pen, p1, p2);
            }
            g.Restore(state);
        }
    }

    public class RadiusPanel : Panel
    {
        private int _radius = 14;
        private Color _fillColor = Theme.BgCard;
        private Color _borderColor = Theme.Border;
        private int _borderThickness = 1;
        private bool _enableGlass = true;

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
            set { if (_radius == value) return; _radius = value; Invalidate(); }
        }

        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        public Color FillColor
        {
            get => _fillColor;
            set { if (_fillColor == value) return; _fillColor = value; Invalidate(); }
        }

        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        public Color BorderColor
        {
            get => _borderColor;
            set { if (_borderColor == value) return; _borderColor = value; Invalidate(); }
        }

        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        [DefaultValue(1)]
        public int BorderThickness
        {
            get => _borderThickness;
            set { if (_borderThickness == value) return; _borderThickness = value; Invalidate(); }
        }

        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        [DefaultValue(true)]
        public bool EnableGlass
        {
            get => _enableGlass;
            set { if (_enableGlass == value) return; _enableGlass = value; Invalidate(); }
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            Rectangle rect = new Rectangle(0, 0, Width - 1, Height - 1);
            if (rect.Width <= 1 || rect.Height <= 1) return;

            using GraphicsPath path = Theme.CreateRoundRect(rect, _radius);

            bool useGlass = _enableGlass && _fillColor.A > 0 && _fillColor.GetBrightness() < 0.72f;
            if (!useGlass)
            {
                using SolidBrush solidBrush = new SolidBrush(_fillColor);
                e.Graphics.FillPath(solidBrush, path);

                if (_borderThickness > 0 && _borderColor.A > 0)
                {
                    using Pen pen = new Pen(_borderColor, _borderThickness);
                    e.Graphics.DrawPath(pen, path);
                }
                return;
            }

            bool isRecessed = _fillColor.R <= 14 && _fillColor.G <= 16 && _fillColor.B <= 22;
            int fillAlpha = isRecessed ? 212 : 162;

            using (SolidBrush tintBrush = new SolidBrush(Color.FromArgb(fillAlpha, _fillColor)))
            {
                e.Graphics.FillPath(tintBrush, path);
            }

            if (!isRecessed)
            {
                using LinearGradientBrush sheen = new LinearGradientBrush(
                    rect,
                    Color.FromArgb(26, 255, 255, 255),
                    Color.FromArgb(4, 255, 255, 255),
                    LinearGradientMode.ForwardDiagonal);
                e.Graphics.FillPath(sheen, path);

                Theme.DrawTopSpecularHighlight(e.Graphics, path, rect, _radius, 76);
            }

            if (_borderThickness > 0)
            {
                bool customHighlightBorder = _borderColor != Theme.Border && _borderColor.A > 0 && _borderColor.GetSaturation() > 0.25f;
                if (customHighlightBorder)
                {
                    using Pen pen = new Pen(_borderColor, _borderThickness);
                    e.Graphics.DrawPath(pen, path);
                }
                else
                {
                    Color topRim = isRecessed ? Color.FromArgb(30, 255, 255, 255) : Color.FromArgb(62, 255, 255, 255);
                    Color botRim = isRecessed ? Color.FromArgb(18, 255, 255, 255) : Color.FromArgb(20, 255, 255, 255);
                    Theme.DrawFresnelRim(e.Graphics, path, rect, topRim, botRim, _borderThickness);
                }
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
            set { if (_fillColor == value) return; _fillColor = value; Invalidate(); }
        }

        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        public Color HoverColor
        {
            get => _hoverColor;
            set { if (_hoverColor == value) return; _hoverColor = value; Invalidate(); }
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
            if (rect.Width <= 1 || rect.Height <= 1) return;

            Color baseColor = _isPressed
                ? ControlPaint.Dark(_fillColor.A > 0 ? _fillColor : _hoverColor, 0.08f)
                : _isHovered
                    ? _hoverColor
                    : _fillColor;

            bool visibleBg = baseColor.A > 0;
            using GraphicsPath path = Theme.CreateRoundRect(rect, _radius);

            if (visibleBg)
            {
                bool isVibrant = baseColor.GetSaturation() > 0.35f;
                int bgAlpha = !Enabled
                    ? 95
                    : isVibrant
                        ? (_isHovered ? 238 : 220)
                        : (_isHovered ? 176 : 146);

                using (SolidBrush fillBrush = new SolidBrush(Color.FromArgb(bgAlpha, baseColor)))
                {
                    e.Graphics.FillPath(fillBrush, path);
                }

                if (Enabled)
                {
                    int topSheen = isVibrant ? 48 : 34;
                    using LinearGradientBrush sheen = new LinearGradientBrush(
                        rect,
                        Color.FromArgb(topSheen, 255, 255, 255),
                        Color.FromArgb(4, 255, 255, 255),
                        LinearGradientMode.Vertical);
                    e.Graphics.FillPath(sheen, path);

                    Theme.DrawTopSpecularHighlight(e.Graphics, path, rect, _radius, isVibrant ? 115 : 88);
                }

                Color rimTop = !Enabled
                    ? Color.FromArgb(24, 255, 255, 255)
                    : _isHovered
                        ? Color.FromArgb(110, 255, 255, 255)
                        : Color.FromArgb(isVibrant ? 92 : 66, 255, 255, 255);
                Color rimBot = Color.FromArgb(isVibrant ? 28 : 18, 255, 255, 255);
                Theme.DrawFresnelRim(e.Graphics, path, rect, rimTop, rimBot, 1f);
            }
            else if (_borderColor.A > 0)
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

            Color textColor = Enabled ? ForeColor : Color.FromArgb(115, ForeColor);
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
            if (rect.Width <= 1 || rect.Height <= 1) return;

            Color bg = _isActive ? Theme.PillGreenBg : Theme.PillRedBg;
            Color fg = _isActive ? Theme.PillGreenText : Theme.PillRedText;

            using GraphicsPath path = Theme.CreateRoundRect(rect, Height / 2);
            using (SolidBrush bgBrush = new SolidBrush(Color.FromArgb(182, bg)))
            {
                e.Graphics.FillPath(bgBrush, path);
            }

            using (LinearGradientBrush sheen = new LinearGradientBrush(
                rect,
                Color.FromArgb(30, 255, 255, 255),
                Color.FromArgb(0, 255, 255, 255),
                LinearGradientMode.Vertical))
            {
                e.Graphics.FillPath(sheen, path);
            }

            Theme.DrawFresnelRim(
                e.Graphics,
                path,
                rect,
                Color.FromArgb(95, fg),
                Color.FromArgb(32, fg),
                1f);

            int dotSize = 7;
            int gap = 6;
            TextFormatFlags flags = TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.SingleLine | TextFormatFlags.NoPadding;
            Size textSize = TextRenderer.MeasureText(e.Graphics, Text, Font, Size.Empty, flags);
            int totalWidth = dotSize + gap + textSize.Width;
            int startX = Math.Max(8, (Width - totalWidth) / 2);
            int dotY = (Height - dotSize) / 2;

            using (SolidBrush glowBrush = new SolidBrush(Color.FromArgb(72, fg)))
            {
                e.Graphics.FillEllipse(glowBrush, startX - 2, dotY - 2, dotSize + 4, dotSize + 4);
            }
            using (SolidBrush dotBrush = new SolidBrush(fg))
            {
                e.Graphics.FillEllipse(dotBrush, startX, dotY, dotSize, dotSize);
            }

            Rectangle textRect = new Rectangle(startX + dotSize + gap, 0, textSize.Width + 2, Height);
            TextRenderer.DrawText(e.Graphics, Text, Font, textRect, fg, flags);
        }
    }

    public class DarkCheckBox : Control
    {
        private bool _checked = true;
        private bool _isHovered;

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

        protected override void OnMouseEnter(EventArgs e)
        {
            _isHovered = true;
            Invalidate();
            base.OnMouseEnter(e);
        }

        protected override void OnMouseLeave(EventArgs e)
        {
            _isHovered = false;
            Invalidate();
            base.OnMouseLeave(e);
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
            Color baseFill = _checked ? Theme.Blue : Theme.BgSecondary;
            using (SolidBrush fill = new SolidBrush(Color.FromArgb(_checked ? 226 : (_isHovered ? 185 : 152), baseFill)))
            {
                e.Graphics.FillPath(fill, path);
            }

            using (LinearGradientBrush sheen = new LinearGradientBrush(
                boxRect,
                Color.FromArgb(46, 255, 255, 255),
                Color.FromArgb(4, 255, 255, 255),
                LinearGradientMode.Vertical))
            {
                e.Graphics.FillPath(sheen, path);
            }

            Theme.DrawFresnelRim(
                e.Graphics,
                path,
                boxRect,
                _checked ? Color.FromArgb(120, 255, 255, 255) : Color.FromArgb(_isHovered ? 95 : 58, 255, 255, 255),
                Color.FromArgb(24, 255, 255, 255),
                1f);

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

            _innerBox.GotFocus += (_, _) => BorderColor = Theme.Blue;
            _innerBox.LostFocus += (_, _) => BorderColor = Theme.Border;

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

    public class BadgePill : Control
    {
        private int _borderRadius = 13;
        private int _borderThickness = 1;
        private int _backgroundAlpha = 182;
        private Color _fillColor = Theme.PillGreenBg;
        private Color _borderColor = Theme.PillGreenText;
        private ContentAlignment _textAlign = ContentAlignment.MiddleCenter;
        private bool _enableGlass = true;

        public BadgePill()
        {
            SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw | ControlStyles.SupportsTransparentBackColor, true);
            DoubleBuffered = true;
            Font = new Font("Segoe UI", 8.5f, FontStyle.Bold);
            Size = new Size(102, 26);
            BackColor = Color.Transparent;
            ForeColor = Theme.PillGreenText;
            Text = "Etiket";
        }

        [Category("Appearance")]
        [Browsable(true)]
        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        [DefaultValue(13)]
        public int BorderRadius
        {
            get => _borderRadius;
            set { _borderRadius = Math.Max(0, value); Invalidate(); }
        }

        [Category("Appearance")]
        [Browsable(true)]
        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        public Color FillColor
        {
            get => _fillColor;
            set { if (_fillColor == value) return; _fillColor = value; Invalidate(); }
        }

        [Category("Appearance")]
        [Browsable(true)]
        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        public Color BorderColor
        {
            get => _borderColor;
            set { if (_borderColor == value) return; _borderColor = value; Invalidate(); }
        }

        [Category("Appearance")]
        [Browsable(true)]
        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        [DefaultValue(1)]
        public int BorderThickness
        {
            get => _borderThickness;
            set { _borderThickness = Math.Max(0, value); Invalidate(); }
        }

        [Category("Appearance")]
        [Browsable(true)]
        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        [DefaultValue(182)]
        public int BackgroundAlpha
        {
            get => _backgroundAlpha;
            set { _backgroundAlpha = Math.Clamp(value, 0, 255); Invalidate(); }
        }

        [Category("Appearance")]
        [Browsable(true)]
        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        [DefaultValue(true)]
        public bool EnableGlass
        {
            get => _enableGlass;
            set { if (_enableGlass == value) return; _enableGlass = value; Invalidate(); }
        }

        [Category("Appearance")]
        [Browsable(true)]
        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        [DefaultValue(ContentAlignment.MiddleCenter)]
        public ContentAlignment TextAlign
        {
            get => _textAlign;
            set { if (_textAlign == value) return; _textAlign = value; Invalidate(); }
        }

        [Browsable(true)]
        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        [AllowNull]
        public override string Text
        {
            get => base.Text ?? string.Empty;
            set { base.Text = value ?? string.Empty; Invalidate(); }
        }

        [Browsable(true)]
        [DesignerSerializationVisibility(DesignerSerializationVisibility.Visible)]
        public override Color ForeColor
        {
            get => base.ForeColor;
            set { base.ForeColor = value; Invalidate(); }
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            Rectangle rect = new Rectangle(0, 0, Width - 1, Height - 1);
            if (rect.Width <= 1 || rect.Height <= 1) return;

            int radius = _borderRadius > 0 ? Math.Min(_borderRadius, Math.Min(rect.Width, rect.Height) / 2) : 0;
            using GraphicsPath path = radius > 0
                ? Theme.CreateRoundRect(rect, radius)
                : CreateRectPath(rect);

            if (_fillColor.A > 0 && _backgroundAlpha > 0)
            {
                int effectiveAlpha = Math.Min(_fillColor.A, _backgroundAlpha);
                using SolidBrush bgBrush = new SolidBrush(Color.FromArgb(effectiveAlpha, _fillColor));
                e.Graphics.FillPath(bgBrush, path);
            }

            if (_enableGlass && _fillColor.A > 0 && _backgroundAlpha > 0)
            {
                using LinearGradientBrush sheen = new LinearGradientBrush(
                    rect,
                    Color.FromArgb(30, 255, 255, 255),
                    Color.FromArgb(0, 255, 255, 255),
                    LinearGradientMode.Vertical);
                e.Graphics.FillPath(sheen, path);
            }

            if (_borderThickness > 0 && _borderColor.A > 0)
            {
                if (_enableGlass)
                {
                    Theme.DrawFresnelRim(
                        e.Graphics,
                        path,
                        rect,
                        Color.FromArgb(Math.Min(255, Math.Max(95, (int)_borderColor.A)), _borderColor),
                        Color.FromArgb(Math.Max(32, (int)_borderColor.A / 3), _borderColor),
                        _borderThickness);
                }
                else
                {
                    using Pen borderPen = new Pen(_borderColor, _borderThickness);
                    e.Graphics.DrawPath(borderPen, path);
                }
            }

            TextFormatFlags flags = TextFormatFlags.VerticalCenter | TextFormatFlags.SingleLine | TextFormatFlags.EndEllipsis;
            flags |= _textAlign switch
            {
                ContentAlignment.TopLeft or ContentAlignment.MiddleLeft or ContentAlignment.BottomLeft => TextFormatFlags.Left,
                ContentAlignment.TopRight or ContentAlignment.MiddleRight or ContentAlignment.BottomRight => TextFormatFlags.Right,
                _ => TextFormatFlags.HorizontalCenter
            };

            Rectangle textRect = new Rectangle(6, 0, Math.Max(1, Width - 12), Height);
            TextRenderer.DrawText(e.Graphics, Text, Font, textRect, ForeColor, flags);
        }

        private static GraphicsPath CreateRectPath(Rectangle rect)
        {
            GraphicsPath path = new GraphicsPath();
            path.AddRectangle(rect);
            return path;
        }
    }

}
