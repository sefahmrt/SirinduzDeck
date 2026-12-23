using System.Drawing.Imaging;

namespace SirinduzDeckStudio.Services
{
    public sealed class PickedFileResult
    {
        public bool Canceled { get; set; }
        public string Path { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string IconBase64 { get; set; } = string.Empty;
    }

    public static class NativeFileHelper
    {
        public static PickedFileResult Pick(string mode, IWin32Window? owner = null)
        {
            if (string.Equals(mode, "folder", StringComparison.OrdinalIgnoreCase))
            {
                using FolderBrowserDialog dlg = new();
                DialogResult result = owner != null ? dlg.ShowDialog(owner) : dlg.ShowDialog();
                if (result != DialogResult.OK)
                {
                    return new PickedFileResult { Canceled = true };
                }

                string folderPath = dlg.SelectedPath;
                return new PickedFileResult
                {
                    Canceled = false,
                    Path = folderPath,
                    Name = Path.GetFileName(folderPath.TrimEnd(Path.DirectorySeparatorChar))
                };
            }

            using OpenFileDialog openDlg = new()
            {
                CheckFileExists = true,
                DereferenceLinks = true,
                Filter = string.Equals(mode, "exe", StringComparison.OrdinalIgnoreCase)
                    ? "Uygulamalar (*.exe;*.lnk;*.bat;*.cmd)|*.exe;*.lnk;*.bat;*.cmd|Tüm Dosyalar (*.*)|*.*"
                    : "Tüm Dosyalar (*.*)|*.*"
            };

            DialogResult openResult = owner != null ? openDlg.ShowDialog(owner) : openDlg.ShowDialog();
            if (openResult != DialogResult.OK)
            {
                return new PickedFileResult { Canceled = true };
            }

            string filePath = openDlg.FileName;
            return new PickedFileResult
            {
                Canceled = false,
                Path = filePath,
                Name = Path.GetFileNameWithoutExtension(filePath),
                IconBase64 = ExtractIconAsDataUrl(filePath)
            };
        }

        public static string ExtractIconAsDataUrl(string filePath)
        {
            try
            {
                if (!File.Exists(filePath)) return string.Empty;
                using Icon? icon = Icon.ExtractAssociatedIcon(filePath);
                if (icon == null) return string.Empty;
                using Bitmap bmp = icon.ToBitmap();
                using MemoryStream ms = new();
                bmp.Save(ms, ImageFormat.Png);
                return "data:image/png;base64," + Convert.ToBase64String(ms.ToArray());
            }
            catch
            {
                return string.Empty;
            }
        }
    }
}
