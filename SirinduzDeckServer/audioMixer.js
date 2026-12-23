const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const IDLE_TIMEOUT_MS = 5 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 15000;

const PS_WORKER_SCRIPT = [
  '[Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)',
  '[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)',
  '$OutputEncoding = [System.Text.UTF8Encoding]::new($false)',
  '$ErrorActionPreference = "Stop"',
  '$csharp = @\'',
  'using System;',
  'using System.Collections.Generic;',
  'using System.Diagnostics;',
  'using System.Drawing;',
  'using System.Drawing.Drawing2D;',
  'using System.Drawing.Imaging;',
  'using System.IO;',
  'using System.Runtime.InteropServices;',
  'using System.Text;',
  '',
  'namespace SirinduzAudio {',
  '  [ComImport]',
  '  [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6")]',
  '  [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]',
  '  internal interface IMMDeviceEnumerator {',
  '    [PreserveSig]',
  '    int EnumAudioEndpoints(int dataFlow, int dwStateMask, out IntPtr ppDevices);',
  '    [PreserveSig]',
  '    int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice ppEndpoint);',
  '  }',
  '',
  '  [ComImport]',
  '  [Guid("D666063F-1587-4E43-81F1-B948E807363F")]',
  '  [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]',
  '  internal interface IMMDevice {',
  '    [PreserveSig]',
  '    int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);',
  '  }',
  '',
  '  [ComImport]',
  '  [Guid("5CDF2C82-841E-4546-9722-0CF74078229A")]',
  '  [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]',
  '  internal interface IAudioEndpointVolume {',
  '    [PreserveSig]',
  '    int RegisterControlChangeNotify(IntPtr pNotify);',
  '    [PreserveSig]',
  '    int UnregisterControlChangeNotify(IntPtr pNotify);',
  '    [PreserveSig]',
  '    int GetChannelCount(out int pnChannelCount);',
  '    [PreserveSig]',
  '    int SetMasterVolumeLevel(float fLevelDB, ref Guid pguidEventContext);',
  '    [PreserveSig]',
  '    int SetMasterVolumeLevelScalar(float fLevel, ref Guid pguidEventContext);',
  '    [PreserveSig]',
  '    int GetMasterVolumeLevel(out float pfLevelDB);',
  '    [PreserveSig]',
  '    int GetMasterVolumeLevelScalar(out float pfLevel);',
  '    [PreserveSig]',
  '    int SetChannelVolumeLevel(uint nChannel, float fLevelDB, ref Guid pguidEventContext);',
  '    [PreserveSig]',
  '    int SetChannelVolumeLevelScalar(uint nChannel, float fLevel, ref Guid pguidEventContext);',
  '    [PreserveSig]',
  '    int GetChannelVolumeLevel(uint nChannel, out float pfLevelDB);',
  '    [PreserveSig]',
  '    int GetChannelVolumeLevelScalar(uint nChannel, out float pfLevel);',
  '    [PreserveSig]',
  '    int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, ref Guid pguidEventContext);',
  '    [PreserveSig]',
  '    int GetMute([MarshalAs(UnmanagedType.Bool)] out bool pbMute);',
  '  }',
  '',
  '  [ComImport]',
  '  [Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F")]',
  '  [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]',
  '  internal interface IAudioSessionManager2 {',
  '    [PreserveSig]',
  '    int GetAudioSessionControl(IntPtr AudioSessionGuid, int StreamFlags, out IntPtr SessionControl);',
  '    [PreserveSig]',
  '    int GetSimpleAudioVolume(IntPtr AudioSessionGuid, int StreamFlags, out IntPtr AudioVolume);',
  '    [PreserveSig]',
  '    int GetSessionEnumerator(out IAudioSessionEnumerator SessionEnum);',
  '  }',
  '',
  '  [ComImport]',
  '  [Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8")]',
  '  [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]',
  '  internal interface IAudioSessionEnumerator {',
  '    [PreserveSig]',
  '    int GetCount(out int SessionCount);',
  '    [PreserveSig]',
  '    int GetSession(int SessionCount, out IAudioSessionControl Session);',
  '  }',
  '',
  '  [ComImport]',
  '  [Guid("F4B1A599-7266-4319-A8CA-E70ACB11E8CD")]',
  '  [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]',
  '  internal interface IAudioSessionControl {',
  '    [PreserveSig]',
  '    int GetState(out int pRetVal);',
  '    [PreserveSig]',
  '    int GetDisplayName([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);',
  '    [PreserveSig]',
  '    int SetDisplayName([MarshalAs(UnmanagedType.LPWStr)] string Value, ref Guid EventContext);',
  '    [PreserveSig]',
  '    int GetIconPath([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);',
  '    [PreserveSig]',
  '    int SetIconPath([MarshalAs(UnmanagedType.LPWStr)] string Value, ref Guid EventContext);',
  '    [PreserveSig]',
  '    int GetGroupingParam(out Guid pRetVal);',
  '    [PreserveSig]',
  '    int SetGroupingParam(ref Guid Override, ref Guid EventContext);',
  '    [PreserveSig]',
  '    int RegisterAudioSessionNotification(IntPtr NewNotifications);',
  '    [PreserveSig]',
  '    int UnregisterAudioSessionNotification(IntPtr NewNotifications);',
  '  }',
  '',
  '  [ComImport]',
  '  [Guid("bfb7ff88-7239-4fc9-8fa2-07c950be9c6d")]',
  '  [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]',
  '  internal interface IAudioSessionControl2 {',
  '    [PreserveSig]',
  '    int GetState(out int pRetVal);',
  '    [PreserveSig]',
  '    int GetDisplayName([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);',
  '    [PreserveSig]',
  '    int SetDisplayName([MarshalAs(UnmanagedType.LPWStr)] string Value, ref Guid EventContext);',
  '    [PreserveSig]',
  '    int GetIconPath([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);',
  '    [PreserveSig]',
  '    int SetIconPath([MarshalAs(UnmanagedType.LPWStr)] string Value, ref Guid EventContext);',
  '    [PreserveSig]',
  '    int GetGroupingParam(out Guid pRetVal);',
  '    [PreserveSig]',
  '    int SetGroupingParam(ref Guid Override, ref Guid EventContext);',
  '    [PreserveSig]',
  '    int RegisterAudioSessionNotification(IntPtr NewNotifications);',
  '    [PreserveSig]',
  '    int UnregisterAudioSessionNotification(IntPtr NewNotifications);',
  '    [PreserveSig]',
  '    int GetSessionIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);',
  '    [PreserveSig]',
  '    int GetSessionInstanceIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);',
  '    [PreserveSig]',
  '    int GetProcessId(out uint pRetVal);',
  '    [PreserveSig]',
  '    int IsSystemSoundsSession();',
  '    [PreserveSig]',
  '    int SetDuckingPreference([MarshalAs(UnmanagedType.Bool)] bool optOut);',
  '  }',
  '',
  '  [ComImport]',
  '  [Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8")]',
  '  [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]',
  '  internal interface ISimpleAudioVolume {',
  '    [PreserveSig]',
  '    int SetMasterVolume(float fLevel, ref Guid EventContext);',
  '    [PreserveSig]',
  '    int GetMasterVolume(out float pfLevel);',
  '    [PreserveSig]',
  '    int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, ref Guid EventContext);',
  '    [PreserveSig]',
  '    int GetMute([MarshalAs(UnmanagedType.Bool)] out bool pbMute);',
  '  }',
  '',
  '  public class MasterState {',
  '    public int Volume { get; set; }',
  '    public bool Muted { get; set; }',
  '  }',
  '',
  '  public class AppSessionItem {',
  '    public string Id { get; set; }',
  '    public string Name { get; set; }',
  '    public string ProcessName { get; set; }',
  '    public int Volume { get; set; }',
  '    public bool Muted { get; set; }',
  '    public bool Active { get; set; }',
  '    public string Icon { get; set; }',
  '  }',
  '',
  '  public class ListResult {',
  '    public MasterState Master { get; set; }',
  '    public List<AppSessionItem> Apps { get; set; }',
  '  }',
  '',
  '  public class SetAppResult {',
  '    public bool Found { get; set; }',
  '    public string Id { get; set; }',
  '    public int Volume { get; set; }',
  '    public bool Muted { get; set; }',
  '  }',
  '',
  '  internal class AppGroup {',
  '    public string Id;',
  '    public string Name;',
  '    public string ProcessName;',
  '    public string ExePath;',
  '    public int VolumeSum;',
  '    public int Count;',
  '    public bool AllMuted = true;',
  '    public bool AnyActive;',
  '  }',
  '',
  '  public static class Mixer {',
  '    private static readonly Guid CLSID_MMDeviceEnumerator = new Guid("BCDE0395-E52F-467C-8E3D-C4579291692E");',
  '    private static readonly Guid IID_IAudioEndpointVolume = new Guid("5CDF2C82-841E-4546-9722-0CF74078229A");',
  '    private static readonly Guid IID_IAudioSessionManager2 = new Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F");',
  '    private const int CLSCTX_ALL = 23;',
  '    private const uint PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;',
  '    private static readonly Dictionary<string, string> IconCache = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);',
  '',
  '    [DllImport("kernel32.dll", SetLastError = true)]',
  '    private static extern IntPtr OpenProcess(uint dwDesiredAccess, bool bInheritHandle, uint dwProcessId);',
  '',
  '    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]',
  '    private static extern bool QueryFullProcessImageName(IntPtr hProcess, uint dwFlags, StringBuilder lpExeName, ref int lpdwSize);',
  '',
  '    [DllImport("kernel32.dll", SetLastError = true)]',
  '    private static extern bool CloseHandle(IntPtr hObject);',
  '',
  '    private static IMMDevice GetDefaultDevice() {',
  '      Type t = Type.GetTypeFromCLSID(CLSID_MMDeviceEnumerator);',
  '      object obj = Activator.CreateInstance(t);',
  '      IMMDeviceEnumerator enumerator = (IMMDeviceEnumerator)obj;',
  '      try {',
  '        IMMDevice device;',
  '        int hr = enumerator.GetDefaultAudioEndpoint(0, 1, out device);',
  '        if (hr != 0 || device == null) {',
  '          throw new InvalidOperationException("Varsayilan ses cikis aygiti bulunamadi");',
  '        }',
  '        return device;',
  '      } finally {',
  '        if (enumerator != null) Marshal.ReleaseComObject(enumerator);',
  '      }',
  '    }',
  '',
  '    private static int ToPercent(float scalar) {',
  '      int val = (int)Math.Round(scalar * 100.0);',
  '      if (val < 0) return 0;',
  '      if (val > 100) return 100;',
  '      return val;',
  '    }',
  '',
  '    private static float ClampScalar(double percent) {',
  '      if (percent < 0.0) return 0.0f;',
  '      if (percent > 100.0) return 1.0f;',
  '      return (float)(percent / 100.0);',
  '    }',
  '',
  '    private static string Capitalize(string value) {',
  '      if (string.IsNullOrWhiteSpace(value)) return value;',
  '      if (value.Length == 1) return value.ToUpperInvariant();',
  '      return char.ToUpperInvariant(value[0]) + value.Substring(1);',
  '    }',
  '',
  '    private static string GetExePath(uint pid, Process proc) {',
  '      IntPtr handle = IntPtr.Zero;',
  '      try {',
  '        handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid);',
  '        if (handle != IntPtr.Zero) {',
  '          var sb = new StringBuilder(1024);',
  '          int size = sb.Capacity;',
  '          if (QueryFullProcessImageName(handle, 0, sb, ref size) && size > 0) {',
  '            return sb.ToString(0, size);',
  '          }',
  '        }',
  '      } catch {',
  '      } finally {',
  '        if (handle != IntPtr.Zero) CloseHandle(handle);',
  '      }',
  '      try {',
  '        if (proc != null && proc.MainModule != null) {',
  '          return proc.MainModule.FileName;',
  '        }',
  '      } catch {',
  '      }',
  '      return null;',
  '    }',
  '',
  '    private static string GetCachedIcon(string exePath, string processKey) {',
  '      string cacheKey = !string.IsNullOrWhiteSpace(exePath) ? exePath : processKey;',
  '      if (string.IsNullOrWhiteSpace(cacheKey)) return null;',
  '      string cached;',
  '      if (IconCache.TryGetValue(cacheKey, out cached)) {',
  '        return cached;',
  '      }',
  '      string result = null;',
  '      try {',
  '        if (!string.IsNullOrWhiteSpace(exePath) && File.Exists(exePath)) {',
  '          using (Icon ico = Icon.ExtractAssociatedIcon(exePath)) {',
  '            if (ico != null) {',
  '              using (Bitmap src = ico.ToBitmap())',
  '              using (Bitmap dst = new Bitmap(32, 32, PixelFormat.Format32bppArgb))',
  '              using (Graphics g = Graphics.FromImage(dst))',
  '              using (MemoryStream ms = new MemoryStream()) {',
  '                g.InterpolationMode = InterpolationMode.HighQualityBicubic;',
  '                g.SmoothingMode = SmoothingMode.HighQuality;',
  '                g.PixelOffsetMode = PixelOffsetMode.HighQuality;',
  '                g.CompositingQuality = CompositingQuality.HighQuality;',
  '                g.Clear(Color.Transparent);',
  '                g.DrawImage(src, 0, 0, 32, 32);',
  '                dst.Save(ms, ImageFormat.Png);',
  '                result = "data:image/png;base64," + Convert.ToBase64String(ms.ToArray());',
  '              }',
  '            }',
  '          }',
  '        }',
  '      } catch {',
  '        result = null;',
  '      }',
  '      IconCache[cacheKey] = result;',
  '      return result;',
  '    }',
  '',
  '    private static string GetDisplayNameForProcess(Process proc, string procName, string exePath) {',
  '      try {',
  '        if (proc != null && proc.MainModule != null && proc.MainModule.FileVersionInfo != null) {',
  '          string desc = proc.MainModule.FileVersionInfo.FileDescription;',
  '          if (!string.IsNullOrWhiteSpace(desc)) {',
  '            return desc.Trim();',
  '          }',
  '        }',
  '      } catch {',
  '      }',
  '      try {',
  '        if (!string.IsNullOrWhiteSpace(exePath) && File.Exists(exePath)) {',
  '          string desc = FileVersionInfo.GetVersionInfo(exePath).FileDescription;',
  '          if (!string.IsNullOrWhiteSpace(desc)) {',
  '            return desc.Trim();',
  '          }',
  '        }',
  '      } catch {',
  '      }',
  '      return Capitalize(procName);',
  '    }',
  '',
  '    private static MasterState ReadMaster(IMMDevice device) {',
  '      object epObj = null;',
  '      IAudioEndpointVolume ep = null;',
  '      try {',
  '        Guid iid = IID_IAudioEndpointVolume;',
  '        int hr = device.Activate(ref iid, CLSCTX_ALL, IntPtr.Zero, out epObj);',
  '        if (hr != 0 || epObj == null) {',
  '          return new MasterState { Volume = 0, Muted = false };',
  '        }',
  '        ep = (IAudioEndpointVolume)epObj;',
  '        float level = 0.0f;',
  '        bool muted = false;',
  '        ep.GetMasterVolumeLevelScalar(out level);',
  '        ep.GetMute(out muted);',
  '        return new MasterState { Volume = ToPercent(level), Muted = muted };',
  '      } finally {',
  '        if (ep != null) Marshal.ReleaseComObject(ep);',
  '        else if (epObj != null) Marshal.ReleaseComObject(epObj);',
  '      }',
  '    }',
  '',
  '    public static MasterState SetMaster(bool hasVolume, double volume, bool hasMuted, bool muted) {',
  '      IMMDevice device = null;',
  '      object epObj = null;',
  '      IAudioEndpointVolume ep = null;',
  '      try {',
  '        device = GetDefaultDevice();',
  '        Guid iid = IID_IAudioEndpointVolume;',
  '        int hr = device.Activate(ref iid, CLSCTX_ALL, IntPtr.Zero, out epObj);',
  '        if (hr != 0 || epObj == null) {',
  '          throw new InvalidOperationException("Ana ses denetimi baslatilamadi");',
  '        }',
  '        ep = (IAudioEndpointVolume)epObj;',
  '        Guid ctx = Guid.Empty;',
  '        if (hasVolume) {',
  '          ep.SetMasterVolumeLevelScalar(ClampScalar(volume), ref ctx);',
  '        }',
  '        if (hasMuted) {',
  '          ep.SetMute(muted, ref ctx);',
  '        } else if (hasVolume && volume <= 0) {',
  '          ep.SetMute(true, ref ctx);',
  '        } else if (hasVolume && volume > 0) {',
  '          ep.SetMute(false, ref ctx);',
  '        }',
  '        float outLevel = 0.0f;',
  '        bool outMuted = false;',
  '        ep.GetMasterVolumeLevelScalar(out outLevel);',
  '        ep.GetMute(out outMuted);',
  '        return new MasterState { Volume = ToPercent(outLevel), Muted = outMuted };',
  '      } finally {',
  '        if (ep != null) Marshal.ReleaseComObject(ep);',
  '        else if (epObj != null) Marshal.ReleaseComObject(epObj);',
  '        if (device != null) Marshal.ReleaseComObject(device);',
  '      }',
  '    }',
  '',
  '    public static ListResult List() {',
  '      IMMDevice device = null;',
  '      object mgrObj = null;',
  '      IAudioSessionManager2 mgr = null;',
  '      IAudioSessionEnumerator enumerator = null;',
  '      var groups = new Dictionary<string, AppGroup>(StringComparer.OrdinalIgnoreCase);',
  '      try {',
  '        device = GetDefaultDevice();',
  '        MasterState master = ReadMaster(device);',
  '        Guid iid = IID_IAudioSessionManager2;',
  '        int hr = device.Activate(ref iid, CLSCTX_ALL, IntPtr.Zero, out mgrObj);',
  '        if (hr == 0 && mgrObj != null) {',
  '          mgr = (IAudioSessionManager2)mgrObj;',
  '          hr = mgr.GetSessionEnumerator(out enumerator);',
  '          if (hr == 0 && enumerator != null) {',
  '            int count = 0;',
  '            enumerator.GetCount(out count);',
  '            for (int i = 0; i < count; i++) {',
  '              IAudioSessionControl ctrl = null;',
  '              try {',
  '                if (enumerator.GetSession(i, out ctrl) != 0 || ctrl == null) continue;',
  '                int state = 0;',
  '                if (ctrl.GetState(out state) != 0 || state == 2) continue;',
  '                IAudioSessionControl2 ctrl2 = ctrl as IAudioSessionControl2;',
  '                ISimpleAudioVolume volCtrl = ctrl as ISimpleAudioVolume;',
  '                if (ctrl2 == null || volCtrl == null) continue;',
  '                bool isSystem = ctrl2.IsSystemSoundsSession() == 0;',
  '                string key;',
  '                string displayName;',
  '                string exePath = null;',
  '                if (isSystem) {',
  '                  key = "system";',
  '                  displayName = "Sistem Sesleri";',
  '                } else {',
  '                  uint pid = 0;',
  '                  if (ctrl2.GetProcessId(out pid) != 0 || pid == 0) continue;',
  '                  Process proc = null;',
  '                  try {',
  '                    proc = Process.GetProcessById((int)pid);',
  '                    string pName = proc.ProcessName;',
  '                    if (string.IsNullOrWhiteSpace(pName)) continue;',
  '                    key = pName.ToLowerInvariant();',
  '                    exePath = GetExePath(pid, proc);',
  '                    displayName = GetDisplayNameForProcess(proc, pName, exePath);',
  '                  } catch {',
  '                    continue;',
  '                  } finally {',
  '                    if (proc != null) proc.Dispose();',
  '                  }',
  '                }',
  '                float scalar = 0.0f;',
  '                bool muted = false;',
  '                volCtrl.GetMasterVolume(out scalar);',
  '                volCtrl.GetMute(out muted);',
  '                int volPct = ToPercent(scalar);',
  '                bool active = state == 1;',
  '                AppGroup grp;',
  '                if (!groups.TryGetValue(key, out grp)) {',
  '                  grp = new AppGroup {',
  '                    Id = key,',
  '                    Name = displayName,',
  '                    ProcessName = key,',
  '                    ExePath = exePath,',
  '                    VolumeSum = 0,',
  '                    Count = 0,',
  '                    AllMuted = true,',
  '                    AnyActive = false',
  '                  };',
  '                  groups[key] = grp;',
  '                } else if (string.IsNullOrWhiteSpace(grp.ExePath) && !string.IsNullOrWhiteSpace(exePath)) {',
  '                  grp.ExePath = exePath;',
  '                }',
  '                grp.VolumeSum += volPct;',
  '                grp.Count += 1;',
  '                grp.AllMuted = grp.AllMuted && muted;',
  '                grp.AnyActive = grp.AnyActive || active;',
  '              } catch {',
  '              } finally {',
  '                if (ctrl != null) Marshal.ReleaseComObject(ctrl);',
  '              }',
  '            }',
  '          }',
  '        }',
  '        var apps = new List<AppSessionItem>();',
  '        foreach (var grp in groups.Values) {',
  '          if (grp.Count <= 0) continue;',
  '          apps.Add(new AppSessionItem {',
  '            Id = grp.Id,',
  '            Name = grp.Name,',
  '            ProcessName = grp.ProcessName,',
  '            Volume = (int)Math.Round((double)grp.VolumeSum / grp.Count),',
  '            Muted = grp.AllMuted,',
  '            Active = grp.AnyActive,',
  '            Icon = string.Equals(grp.Id, "system", StringComparison.OrdinalIgnoreCase) ? null : GetCachedIcon(grp.ExePath, grp.ProcessName)',
  '          });',
  '        }',
  '        apps.Sort((a, b) => {',
  '          bool aSys = string.Equals(a.Id, "system", StringComparison.OrdinalIgnoreCase);',
  '          bool bSys = string.Equals(b.Id, "system", StringComparison.OrdinalIgnoreCase);',
  '          if (aSys && !bSys) return 1;',
  '          if (!aSys && bSys) return -1;',
  '          if (a.Active && !b.Active) return -1;',
  '          if (!a.Active && b.Active) return 1;',
  '          return StringComparer.OrdinalIgnoreCase.Compare(a.Name, b.Name);',
  '        });',
  '        return new ListResult { Master = master, Apps = apps };',
  '      } finally {',
  '        if (enumerator != null) Marshal.ReleaseComObject(enumerator);',
  '        if (mgr != null) Marshal.ReleaseComObject(mgr);',
  '        else if (mgrObj != null) Marshal.ReleaseComObject(mgrObj);',
  '        if (device != null) Marshal.ReleaseComObject(device);',
  '      }',
  '    }',
  '',
  '    public static SetAppResult SetApp(string id, string processName, bool hasVolume, double volume, bool hasMuted, bool muted) {',
  '      string rawId = (id ?? "").Trim().ToLowerInvariant();',
  '      string rawProc = (processName ?? "").Trim().ToLowerInvariant();',
  '      string needle = rawProc.Length > 0 ? rawProc : rawId;',
  '      bool targetSystem = rawId == "system" || needle == "system";',
  '      IMMDevice device = null;',
  '      object mgrObj = null;',
  '      IAudioSessionManager2 mgr = null;',
  '      IAudioSessionEnumerator enumerator = null;',
  '      int matched = 0;',
  '      int volumeSum = 0;',
  '      bool allMuted = true;',
  '      try {',
  '        device = GetDefaultDevice();',
  '        Guid iid = IID_IAudioSessionManager2;',
  '        int hr = device.Activate(ref iid, CLSCTX_ALL, IntPtr.Zero, out mgrObj);',
  '        if (hr != 0 || mgrObj == null) {',
  '          throw new InvalidOperationException("Oturum yoneticisi baslatilamadi");',
  '        }',
  '        mgr = (IAudioSessionManager2)mgrObj;',
  '        hr = mgr.GetSessionEnumerator(out enumerator);',
  '        if (hr != 0 || enumerator == null) {',
  '          throw new InvalidOperationException("Ses oturumlari alinamadi");',
  '        }',
  '        int count = 0;',
  '        enumerator.GetCount(out count);',
  '        Guid ctx = Guid.Empty;',
  '        for (int i = 0; i < count; i++) {',
  '          IAudioSessionControl ctrl = null;',
  '          try {',
  '            if (enumerator.GetSession(i, out ctrl) != 0 || ctrl == null) continue;',
  '            int state = 0;',
  '            if (ctrl.GetState(out state) != 0 || state == 2) continue;',
  '            IAudioSessionControl2 ctrl2 = ctrl as IAudioSessionControl2;',
  '            ISimpleAudioVolume volCtrl = ctrl as ISimpleAudioVolume;',
  '            if (ctrl2 == null || volCtrl == null) continue;',
  '            bool isSystem = ctrl2.IsSystemSoundsSession() == 0;',
  '            bool isMatch = false;',
  '            if (targetSystem) {',
  '              isMatch = isSystem;',
  '            } else if (!isSystem && needle.Length > 0) {',
  '              uint pid = 0;',
  '              if (ctrl2.GetProcessId(out pid) == 0 && pid != 0) {',
  '                Process proc = null;',
  '                try {',
  '                  proc = Process.GetProcessById((int)pid);',
  '                  isMatch = string.Equals(proc.ProcessName, needle, StringComparison.OrdinalIgnoreCase);',
  '                } catch {',
  '                } finally {',
  '                  if (proc != null) proc.Dispose();',
  '                }',
  '              }',
  '            }',
  '            if (!isMatch) continue;',
  '            if (hasVolume) {',
  '              volCtrl.SetMasterVolume(ClampScalar(volume), ref ctx);',
  '            }',
  '            if (hasMuted) {',
  '              volCtrl.SetMute(muted, ref ctx);',
  '            } else if (hasVolume && volume <= 0) {',
  '              volCtrl.SetMute(true, ref ctx);',
  '            } else if (hasVolume && volume > 0) {',
  '              volCtrl.SetMute(false, ref ctx);',
  '            }',
  '            float outScalar = 0.0f;',
  '            bool outMuted = false;',
  '            volCtrl.GetMasterVolume(out outScalar);',
  '            volCtrl.GetMute(out outMuted);',
  '            matched++;',
  '            volumeSum += ToPercent(outScalar);',
  '            allMuted = allMuted && outMuted;',
  '          } catch {',
  '          } finally {',
  '            if (ctrl != null) Marshal.ReleaseComObject(ctrl);',
  '          }',
  '        }',
  '        return new SetAppResult {',
  '          Found = matched > 0,',
  '          Id = targetSystem ? "system" : needle,',
  '          Volume = matched > 0 ? (int)Math.Round((double)volumeSum / matched) : 0,',
  '          Muted = matched > 0 ? allMuted : false',
  '        };',
  '      } finally {',
  '        if (enumerator != null) Marshal.ReleaseComObject(enumerator);',
  '        if (mgr != null) Marshal.ReleaseComObject(mgr);',
  '        else if (mgrObj != null) Marshal.ReleaseComObject(mgrObj);',
  '        if (device != null) Marshal.ReleaseComObject(device);',
  '      }',
  '    }',
  '  }',
  '}',
  '\'@',
  'Add-Type -TypeDefinition $csharp -Language CSharp -ReferencedAssemblies System.Drawing',
  'function Write-Resp($obj) {',
  '  $line = $obj | ConvertTo-Json -Compress -Depth 6',
  '  [Console]::Out.WriteLine($line)',
  '  [Console]::Out.Flush()',
  '}',
  'while ($true) {',
  '  $raw = [Console]::In.ReadLine()',
  '  if ($null -eq $raw) { break }',
  '  if ([string]::IsNullOrWhiteSpace($raw)) { continue }',
  '  $reqId = $null',
  '  try {',
  '    $req = $raw | ConvertFrom-Json',
  '    $reqId = $req.reqId',
  '    $cmd = [string]$req.cmd',
  '    if ($cmd -eq "list") {',
  '      $res = [SirinduzAudio.Mixer]::List()',
  '      $appList = @()',
  '      foreach ($a in $res.Apps) {',
  '        $appList += @{',
  '          id = $a.Id',
  '          name = $a.Name',
  '          processName = $a.ProcessName',
  '          volume = [int]$a.Volume',
  '          muted = [bool]$a.Muted',
  '          active = [bool]$a.Active',
  '          icon = $a.Icon',
  '        }',
  '      }',
  '      Write-Resp @{',
  '        reqId = $reqId',
  '        ok = $true',
  '        master = @{ volume = [int]$res.Master.Volume; muted = [bool]$res.Master.Muted }',
  '        apps = @($appList)',
  '      }',
  '    } elseif ($cmd -eq "set_master") {',
  '      $hasVol = ($null -ne $req.volume)',
  '      $volVal = if ($hasVol) { [double]$req.volume } else { 0.0 }',
  '      $hasMute = ($null -ne $req.muted)',
  '      $muteVal = if ($hasMute) { [bool]$req.muted } else { $false }',
  '      $m = [SirinduzAudio.Mixer]::SetMaster($hasVol, $volVal, $hasMute, $muteVal)',
  '      Write-Resp @{',
  '        reqId = $reqId',
  '        ok = $true',
  '        master = @{ volume = [int]$m.Volume; muted = [bool]$m.Muted }',
  '      }',
  '    } elseif ($cmd -eq "set_app") {',
  '      $hasVol = ($null -ne $req.volume)',
  '      $volVal = if ($hasVol) { [double]$req.volume } else { 0.0 }',
  '      $hasMute = ($null -ne $req.muted)',
  '      $muteVal = if ($hasMute) { [bool]$req.muted } else { $false }',
  '      $idStr = if ($null -ne $req.id) { [string]$req.id } else { "" }',
  '      $procStr = if ($null -ne $req.processName) { [string]$req.processName } else { "" }',
  '      $r = [SirinduzAudio.Mixer]::SetApp($idStr, $procStr, $hasVol, $volVal, $hasMute, $muteVal)',
  '      if (-not $r.Found) {',
  '        Write-Resp @{ reqId = $reqId; ok = $false; message = "Ses oturumu bulunamadi" }',
  '      } else {',
  '        Write-Resp @{',
  '          reqId = $reqId',
  '          ok = $true',
  '          id = $r.Id',
  '          volume = [int]$r.Volume',
  '          muted = [bool]$r.Muted',
  '        }',
  '      }',
  '    } else {',
  '      Write-Resp @{ reqId = $reqId; ok = $false; message = "Gecersiz ses mikseri komutu" }',
  '    }',
  '  } catch {',
  '    Write-Resp @{ reqId = $reqId; ok = $false; message = "Ses mikseri islemi basarisiz oldu" }',
  '  }',
  '}',
].join('\r\n');

let worker = null;
let scriptFilePath = null;
let stdoutBuffer = '';
let nextReqId = 1;
let idleTimer = null;
const pending = new Map();

function clearIdleTimer() {
  if (idleTimer) {
    clearTimeout(idleTimer);
    idleTimer = null;
  }
}

function scheduleIdleShutdown() {
  clearIdleTimer();
  idleTimer = setTimeout(() => {
    if (pending.size === 0) {
      shutdown();
    } else {
      scheduleIdleShutdown();
    }
  }, IDLE_TIMEOUT_MS);
  if (typeof idleTimer.unref === 'function') {
    idleTimer.unref();
  }
}

function rejectAllPending(message) {
  for (const [, entry] of pending) {
    clearTimeout(entry.timer);
    entry.reject(new Error(message));
  }
  pending.clear();
}

function ensureScriptFile() {
  if (scriptFilePath && fs.existsSync(scriptFilePath)) {
    return scriptFilePath;
  }
  const filePath = path.join(os.tmpdir(), `sirinduz-audio-mixer-${process.pid}.ps1`);
  fs.writeFileSync(filePath, `\uFEFF${PS_WORKER_SCRIPT}`, 'utf8');
  scriptFilePath = filePath;
  return filePath;
}

function handleStdoutChunk(chunk) {
  stdoutBuffer += chunk.toString('utf8');
  let idx;
  while ((idx = stdoutBuffer.indexOf('\n')) !== -1) {
    const line = stdoutBuffer.slice(0, idx).trim();
    stdoutBuffer = stdoutBuffer.slice(idx + 1);
    if (!line) continue;
    let payload;
    try {
      payload = JSON.parse(line);
    } catch {
      continue;
    }
    const reqId = payload && payload.reqId;
    const entry = pending.get(reqId);
    if (!entry) continue;
    pending.delete(reqId);
    clearTimeout(entry.timer);
    if (payload.ok === false) {
      entry.reject(new Error(payload.message || 'Ses mikseri işlemi başarısız oldu'));
    } else {
      entry.resolve(payload);
    }
    scheduleIdleShutdown();
  }
}

function ensureWorker() {
  if (worker && !worker.killed && worker.exitCode === null) {
    return worker;
  }
  const filePath = ensureScriptFile();
  stdoutBuffer = '';
  const child = spawn(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', filePath],
    {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    }
  );
  worker = child;
  child.stdout.on('data', handleStdoutChunk);
  child.stderr.on('data', () => {});
  child.on('error', () => {
    if (worker === child) worker = null;
    rejectAllPending('Ses mikseri başlatılamadı');
  });
  child.on('exit', () => {
    if (worker === child) worker = null;
    rejectAllPending('Ses mikseri bağlantısı kesildi');
  });
  scheduleIdleShutdown();
  return child;
}

function sendCommand(payload) {
  return new Promise((resolve, reject) => {
    let proc;
    try {
      proc = ensureWorker();
    } catch {
      reject(new Error('Ses mikseri başlatılamadı'));
      return;
    }
    const reqId = nextReqId++;
    const timer = setTimeout(() => {
      if (!pending.has(reqId)) return;
      pending.delete(reqId);
      reject(new Error('Ses mikseri zaman aşımına uğradı'));
    }, REQUEST_TIMEOUT_MS);
    pending.set(reqId, { resolve, reject, timer });
    scheduleIdleShutdown();
    const message = `${JSON.stringify({ ...payload, reqId })}\n`;
    try {
      proc.stdin.write(message, 'utf8');
    } catch {
      pending.delete(reqId);
      clearTimeout(timer);
      reject(new Error('Ses mikserine komut gönderilemedi'));
    }
  });
}

function clampVolume(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.max(0, Math.min(100, Math.round(num)));
}

async function list() {
  const res = await sendCommand({ cmd: 'list' });
  const apps = Array.isArray(res.apps) ? res.apps : [];
  return {
    ok: true,
    master: {
      volume: clampVolume(res.master && res.master.volume) ?? 0,
      muted: Boolean(res.master && res.master.muted),
    },
    apps: apps.map((app) => ({
      id: String(app.id || ''),
      name: String(app.name || app.processName || app.id || ''),
      processName: String(app.processName || app.id || ''),
      volume: clampVolume(app.volume) ?? 0,
      muted: Boolean(app.muted),
      active: Boolean(app.active),
      icon: typeof app.icon === 'string' && app.icon ? app.icon : null,
    })),
  };
}

async function setMaster(options = {}) {
  const payload = { cmd: 'set_master' };
  if (options.volume !== undefined && options.volume !== null) {
    const vol = clampVolume(options.volume);
    if (vol === null) {
      throw new Error('Geçersiz ana ses seviyesi');
    }
    payload.volume = vol;
  }
  if (typeof options.muted === 'boolean') {
    payload.muted = options.muted;
  }
  if (payload.volume === undefined && payload.muted === undefined) {
    throw new Error('Ses seviyesi veya sessiz durumu gerekli');
  }
  const res = await sendCommand(payload);
  return {
    ok: true,
    master: {
      volume: clampVolume(res.master && res.master.volume) ?? 0,
      muted: Boolean(res.master && res.master.muted),
    },
  };
}

async function setApp(options = {}) {
  const id = typeof options.id === 'string' ? options.id.trim() : '';
  const processName = typeof options.processName === 'string' ? options.processName.trim() : '';
  if (!id && !processName) {
    throw new Error('Uygulama kimliği gerekli');
  }
  const payload = { cmd: 'set_app', id, processName };
  if (options.volume !== undefined && options.volume !== null) {
    const vol = clampVolume(options.volume);
    if (vol === null) {
      throw new Error('Geçersiz uygulama ses seviyesi');
    }
    payload.volume = vol;
  }
  if (typeof options.muted === 'boolean') {
    payload.muted = options.muted;
  }
  if (payload.volume === undefined && payload.muted === undefined) {
    throw new Error('Ses seviyesi veya sessiz durumu gerekli');
  }
  const res = await sendCommand(payload);
  return {
    ok: true,
    id: String(res.id || id || processName),
    volume: clampVolume(res.volume) ?? 0,
    muted: Boolean(res.muted),
  };
}

function shutdown() {
  clearIdleTimer();
  rejectAllPending('Ses mikseri kapatıldı');
  if (worker) {
    const proc = worker;
    worker = null;
    try {
      proc.stdin.end();
    } catch {}
    try {
      proc.kill();
    } catch {}
  }
  if (scriptFilePath) {
    const filePath = scriptFilePath;
    scriptFilePath = null;
    try {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch {}
  }
}

module.exports = {
  list,
  setMaster,
  setApp,
  shutdown,
};
