const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const WORKER_IDLE_MS = 5 * 60 * 1000;
const MAX_EXEC_STEPS = 3000;
const MAX_SUBMACRO_DEPTH = 5;
const STOP_SIGNAL = '__MACRO_STOP__';

const CRITICAL_PROCESSES = new Set([
  'explorer',
  'csrss',
  'wininit',
  'winlogon',
  'services',
  'lsass',
  'smss',
  'svchost',
  'system',
  'idle',
  'dwm',
  'fontdrvhost',
  'sihost',
  'taskhostw',
  'lsm',
  'ntoskrnl',
  'registry',
  'memory compression',
  'spoolsv',
  'audiodg',
  'wmiprvse',
]);

const WIN32_WORKER_PS = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Web.Extensions
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Windows.Forms

Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

[ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
internal interface ISDAudioEndpointVolume {
  int RegisterControlChangeNotify(IntPtr p);
  int UnregisterControlChangeNotify(IntPtr p);
  int GetChannelCount(out uint n);
  int SetMasterVolumeLevel(float l, ref Guid g);
  int SetMasterVolumeLevelScalar(float l, ref Guid g);
  int GetMasterVolumeLevel(out float l);
  int GetMasterVolumeLevelScalar(out float l);
  int SetChannelVolumeLevel(uint c, float l, ref Guid g);
  int SetChannelVolumeLevelScalar(uint c, float l, ref Guid g);
  int GetChannelVolumeLevel(uint c, out float l);
  int GetChannelVolumeLevelScalar(uint c, out float l);
  int SetMute([MarshalAs(UnmanagedType.Bool)] bool m, ref Guid g);
  int GetMute([MarshalAs(UnmanagedType.Bool)] out bool m);
}

[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
internal interface ISDMMDevice {
  int Activate(ref Guid iid, uint ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o);
}

[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
internal interface ISDMMDeviceEnumerator {
  int EnumAudioEndpoints(int flow, int state, out IntPtr devs);
  int GetDefaultAudioEndpoint(int flow, int role, out ISDMMDevice dev);
}

public static class SDWin32 {
  [StructLayout(LayoutKind.Sequential)]
  public struct POINT {
    public int X;
    public int Y;
  }

  [StructLayout(LayoutKind.Sequential)]
  public struct MOUSEINPUT {
    public int dx;
    public int dy;
    public int mouseData;
    public uint dwFlags;
    public uint time;
    public IntPtr dwExtraInfo;
  }

  [StructLayout(LayoutKind.Sequential)]
  public struct KEYBDINPUT {
    public ushort wVk;
    public ushort wScan;
    public uint dwFlags;
    public uint time;
    public IntPtr dwExtraInfo;
  }

  [StructLayout(LayoutKind.Sequential)]
  public struct HARDWAREINPUT {
    public uint uMsg;
    public ushort wParamL;
    public ushort wParamH;
  }

  [StructLayout(LayoutKind.Explicit)]
  public struct InputUnion {
    [FieldOffset(0)] public MOUSEINPUT mi;
    [FieldOffset(0)] public KEYBDINPUT ki;
    [FieldOffset(0)] public HARDWAREINPUT hi;
  }

  [StructLayout(LayoutKind.Sequential)]
  public struct INPUT {
    public uint type;
    public InputUnion U;
  }

  [DllImport("user32.dll")]
  private static extern bool SetProcessDPIAware();

  [DllImport("user32.dll", SetLastError = true)]
  private static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);

  [DllImport("user32.dll")]
  private static extern bool SetCursorPos(int X, int Y);

  [DllImport("user32.dll")]
  private static extern bool GetCursorPos(out POINT lpPoint);

  [DllImport("user32.dll")]
  private static extern int GetSystemMetrics(int nIndex);

  [DllImport("user32.dll")]
  private static extern short VkKeyScanEx(char ch, IntPtr dwhkl);

  [DllImport("user32.dll")]
  private static extern IntPtr GetKeyboardLayout(uint idThread);

  [DllImport("user32.dll")]
  private static extern uint MapVirtualKey(uint uCode, uint uMapType);

  [DllImport("user32.dll")]
  private static extern short GetAsyncKeyState(int vKey);

  [DllImport("user32.dll")]
  private static extern short GetKeyState(int vKey);

  [DllImport("user32.dll")]
  private static extern IntPtr GetDC(IntPtr hWnd);

  [DllImport("user32.dll")]
  private static extern int ReleaseDC(IntPtr hWnd, IntPtr hDC);

  [DllImport("gdi32.dll")]
  private static extern uint GetPixel(IntPtr hdc, int nXPos, int nYPos);

  [DllImport("user32.dll")]
  private static extern IntPtr GetForegroundWindow();

  [DllImport("user32.dll", CharSet = CharSet.Unicode)]
  private static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

  [DllImport("user32.dll")]
  private static extern int GetWindowTextLength(IntPtr hWnd);

  [DllImport("user32.dll")]
  private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

  private delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

  [DllImport("user32.dll")]
  private static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

  [DllImport("user32.dll")]
  private static extern bool IsWindowVisible(IntPtr hWnd);

  [DllImport("user32.dll")]
  private static extern bool IsIconic(IntPtr hWnd);

  [DllImport("user32.dll")]
  private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

  [DllImport("user32.dll")]
  private static extern bool SetForegroundWindow(IntPtr hWnd);

  [DllImport("user32.dll")]
  private static extern bool BringWindowToTop(IntPtr hWnd);

  [DllImport("user32.dll")]
  private static extern IntPtr GetShellWindow();

  [DllImport("user32.dll", CharSet = CharSet.Unicode)]
  private static extern IntPtr FindWindow(string lpClassName, string lpWindowName);

  [DllImport("user32.dll")]
  private static extern bool PostMessage(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);

  [DllImport("user32.dll")]
  private static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);

  [DllImport("kernel32.dll")]
  private static extern uint GetCurrentThreadId();

  [DllImport("user32.dll")]
  private static extern bool OpenClipboard(IntPtr hWndNewOwner);

  [DllImport("user32.dll")]
  private static extern bool CloseClipboard();

  [DllImport("user32.dll")]
  private static extern bool EmptyClipboard();

  [DllImport("user32.dll")]
  private static extern IntPtr GetClipboardData(uint uFormat);

  [DllImport("user32.dll")]
  private static extern IntPtr SetClipboardData(uint uFormat, IntPtr hMem);

  [DllImport("user32.dll")]
  private static extern bool IsClipboardFormatAvailable(uint format);

  [DllImport("kernel32.dll")]
  private static extern IntPtr GlobalAlloc(uint uFlags, UIntPtr dwBytes);

  [DllImport("kernel32.dll")]
  private static extern IntPtr GlobalFree(IntPtr hMem);

  [DllImport("kernel32.dll")]
  private static extern IntPtr GlobalLock(IntPtr hMem);

  [DllImport("kernel32.dll")]
  private static extern bool GlobalUnlock(IntPtr hMem);

  [DllImport("ole32.dll")]
  private static extern int CoCreateInstance(ref Guid clsid, IntPtr outer, uint ctx, ref Guid iid, [MarshalAs(UnmanagedType.IUnknown)] out object o);

  private const uint INPUT_MOUSE = 0;
  private const uint INPUT_KEYBOARD = 1;

  private const uint MOUSEEVENTF_MOVE = 0x0001;
  private const uint MOUSEEVENTF_LEFTDOWN = 0x0002;
  private const uint MOUSEEVENTF_LEFTUP = 0x0004;
  private const uint MOUSEEVENTF_RIGHTDOWN = 0x0008;
  private const uint MOUSEEVENTF_RIGHTUP = 0x0010;
  private const uint MOUSEEVENTF_MIDDLEDOWN = 0x0020;
  private const uint MOUSEEVENTF_MIDDLEUP = 0x0040;
  private const uint MOUSEEVENTF_WHEEL = 0x0800;
  private const uint MOUSEEVENTF_VIRTUALDESK = 0x4000;
  private const uint MOUSEEVENTF_ABSOLUTE = 0x8000;

  private const uint KEYEVENTF_EXTENDEDKEY = 0x0001;
  private const uint KEYEVENTF_KEYUP = 0x0002;
  private const uint KEYEVENTF_UNICODE = 0x0004;

  private class KeyToggleEntry {
    public bool WasDown;
    public bool Toggled;
  }

  private static readonly int INPUT_SIZE = Marshal.SizeOf(typeof(INPUT));
  private static readonly HashSet<ushort> heldKeys = new HashSet<ushort>();
  private static readonly HashSet<string> heldMouse = new HashSet<string>();
  private static readonly Dictionary<string, KeyToggleEntry> keyToggles = new Dictionary<string, KeyToggleEntry>();

  static SDWin32() {
    try { SetProcessDPIAware(); } catch {}
  }

  private static bool IsExtended(ushort vk) {
    return vk == 0x21 || vk == 0x22 || vk == 0x23 || vk == 0x24 ||
           vk == 0x25 || vk == 0x26 || vk == 0x27 || vk == 0x28 ||
           vk == 0x2C || vk == 0x2D || vk == 0x2E ||
           vk == 0x5B || vk == 0x5C || vk == 0x5D ||
           vk == 0x6F || vk == 0x90 || vk == 0xA3 || vk == 0xA5;
  }

  private static INPUT MakeKey(ushort vk, bool up) {
    INPUT inp = new INPUT();
    inp.type = INPUT_KEYBOARD;
    inp.U.ki.wVk = vk;
    inp.U.ki.wScan = (ushort)MapVirtualKey(vk, 0);
    uint flags = up ? KEYEVENTF_KEYUP : 0u;
    if (IsExtended(vk)) flags |= KEYEVENTF_EXTENDEDKEY;
    inp.U.ki.dwFlags = flags;
    return inp;
  }

  private static INPUT MakeUnicode(ushort ch, bool up) {
    INPUT inp = new INPUT();
    inp.type = INPUT_KEYBOARD;
    inp.U.ki.wVk = 0;
    inp.U.ki.wScan = ch;
    inp.U.ki.dwFlags = KEYEVENTF_UNICODE | (up ? KEYEVENTF_KEYUP : 0u);
    return inp;
  }

  private static INPUT MakeMouse(uint flags, int mouseData) {
    INPUT inp = new INPUT();
    inp.type = INPUT_MOUSE;
    inp.U.mi.dwFlags = flags;
    inp.U.mi.mouseData = mouseData;
    return inp;
  }

  private static INPUT MakeMouseMove(int dx, int dy, uint flags) {
    INPUT inp = new INPUT();
    inp.type = INPUT_MOUSE;
    inp.U.mi.dx = dx;
    inp.U.mi.dy = dy;
    inp.U.mi.dwFlags = flags;
    return inp;
  }

  private static uint DownFlag(string btn) {
    if (btn == "right") return MOUSEEVENTF_RIGHTDOWN;
    if (btn == "middle") return MOUSEEVENTF_MIDDLEDOWN;
    return MOUSEEVENTF_LEFTDOWN;
  }

  private static uint UpFlag(string btn) {
    if (btn == "right") return MOUSEEVENTF_RIGHTUP;
    if (btn == "middle") return MOUSEEVENTF_MIDDLEUP;
    return MOUSEEVENTF_LEFTUP;
  }

  public static int[] GetCursorInfo() {
    POINT pt;
    GetCursorPos(out pt);
    int sw = GetSystemMetrics(0);
    int sh = GetSystemMetrics(1);
    return new int[] { pt.X, pt.Y, sw, sh };
  }

  public static int[] MoveCursor(int x, int y, bool relative) {
    int tx = x;
    int ty = y;
    if (relative) {
      POINT pt;
      GetCursorPos(out pt);
      tx = pt.X + x;
      ty = pt.Y + y;
    }
    int vx = GetSystemMetrics(76);
    int vy = GetSystemMetrics(77);
    int vw = GetSystemMetrics(78);
    int vh = GetSystemMetrics(79);
    if (vw <= 0 || vh <= 0) {
      vx = 0;
      vy = 0;
      vw = GetSystemMetrics(0);
      vh = GetSystemMetrics(1);
    }
    if (vw > 0 && vh > 0) {
      int maxX = vx + vw - 1;
      int maxY = vy + vh - 1;
      if (tx < vx) tx = vx;
      if (tx > maxX) tx = maxX;
      if (ty < vy) ty = vy;
      if (ty > maxY) ty = maxY;
    }
    if (relative) {
      if (x != 0 || y != 0) {
        INPUT[] relMove = new INPUT[] { MakeMouseMove(x, y, MOUSEEVENTF_MOVE) };
        if (SendInput(1, relMove, INPUT_SIZE) == 0) {
          SetCursorPos(tx, ty);
        }
      } else {
        SetCursorPos(tx, ty);
      }
    } else {
      SetCursorPos(tx, ty);
      if (vw > 1 && vh > 1) {
        int absX = (int)Math.Round(((double)(tx - vx) * 65535.0) / (double)(vw - 1));
        int absY = (int)Math.Round(((double)(ty - vy) * 65535.0) / (double)(vh - 1));
        if (absX < 0) absX = 0;
        if (absX > 65535) absX = 65535;
        if (absY < 0) absY = 0;
        if (absY > 65535) absY = 65535;
        INPUT[] absMove = new INPUT[] { MakeMouseMove(absX, absY, MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK) };
        SendInput(1, absMove, INPUT_SIZE);
      }
    }
    return new int[] { tx, ty };
  }

  public static void MouseDown(string btn) {
    string b = (btn == "right" || btn == "middle") ? btn : "left";
    INPUT[] arr = new INPUT[] { MakeMouse(DownFlag(b), 0) };
    SendInput(1, arr, INPUT_SIZE);
    heldMouse.Add(b);
  }

  public static void MouseUp(string btn) {
    if (btn == "all") {
      if (heldMouse.Count == 0) return;
      List<INPUT> list = new List<INPUT>();
      foreach (string b in heldMouse) {
        list.Add(MakeMouse(UpFlag(b), 0));
      }
      heldMouse.Clear();
      INPUT[] arr = list.ToArray();
      SendInput((uint)arr.Length, arr, INPUT_SIZE);
      return;
    }
    string target = (btn == "right" || btn == "middle") ? btn : "left";
    INPUT[] single = new INPUT[] { MakeMouse(UpFlag(target), 0) };
    SendInput(1, single, INPUT_SIZE);
    heldMouse.Remove(target);
  }

  public static void MouseClick(string btn, bool dbl, bool moveFirst, int x, int y) {
    if (moveFirst) {
      int[] target = MoveCursor(x, y, false);
      int nudgeDx = 1;
      int vx = GetSystemMetrics(76);
      int vw = GetSystemMetrics(78);
      if (vw <= 0) {
        vx = 0;
        vw = GetSystemMetrics(0);
      }
      if (vw > 1 && target[0] >= vx + vw - 1) nudgeDx = -1;
      INPUT[] nudgeOut = new INPUT[] { MakeMouseMove(nudgeDx, 0, MOUSEEVENTF_MOVE) };
      INPUT[] nudgeBack = new INPUT[] { MakeMouseMove(-nudgeDx, 0, MOUSEEVENTF_MOVE) };
      SendInput(1, nudgeOut, INPUT_SIZE);
      Thread.Sleep(8);
      SendInput(1, nudgeBack, INPUT_SIZE);
      Thread.Sleep(12);
    }
    string b = (btn == "right" || btn == "middle") ? btn : "left";
    INPUT[] down = new INPUT[] { MakeMouse(DownFlag(b), 0) };
    INPUT[] up = new INPUT[] { MakeMouse(UpFlag(b), 0) };
    SendInput(1, down, INPUT_SIZE);
    Thread.Sleep(15);
    SendInput(1, up, INPUT_SIZE);
    if (dbl) {
      Thread.Sleep(32);
      SendInput(1, down, INPUT_SIZE);
      Thread.Sleep(15);
      SendInput(1, up, INPUT_SIZE);
    }
    heldMouse.Remove(b);
  }

  public static void MouseScroll(int delta) {
    INPUT[] arr = new INPUT[] { MakeMouse(MOUSEEVENTF_WHEEL, delta) };
    SendInput(1, arr, INPUT_SIZE);
  }

  public static ushort CharToVk(char ch) {
    short res = VkKeyScanEx(ch, GetKeyboardLayout(0));
    if (res == -1) return 0;
    return (ushort)(res & 0xFF);
  }

  public static void KeyDown(int[] vks) {
    if (vks == null || vks.Length == 0) return;
    List<INPUT> list = new List<INPUT>();
    for (int i = 0; i < vks.Length; i++) {
      ushort vk = (ushort)vks[i];
      if (vk == 0) continue;
      list.Add(MakeKey(vk, false));
      heldKeys.Add(vk);
    }
    if (list.Count > 0) {
      INPUT[] arr = list.ToArray();
      SendInput((uint)arr.Length, arr, INPUT_SIZE);
    }
  }

  public static void KeyUp(int[] vks, bool all) {
    List<INPUT> list = new List<INPUT>();
    if (all || vks == null || vks.Length == 0) {
      foreach (ushort vk in heldKeys) {
        list.Add(MakeKey(vk, true));
      }
      heldKeys.Clear();
    } else {
      for (int i = vks.Length - 1; i >= 0; i--) {
        ushort vk = (ushort)vks[i];
        if (vk == 0) continue;
        list.Add(MakeKey(vk, true));
        heldKeys.Remove(vk);
      }
    }
    if (list.Count > 0) {
      INPUT[] arr = list.ToArray();
      SendInput((uint)arr.Length, arr, INPUT_SIZE);
    }
  }

  public static void KeyCombo(int[] mods, int mainVk, string fallbackChar) {
    ushort targetVk = (ushort)mainVk;
    List<ushort> extraMods = new List<ushort>();
    if (targetVk == 0 && !string.IsNullOrEmpty(fallbackChar)) {
      short scan = VkKeyScanEx(fallbackChar[0], GetKeyboardLayout(0));
      if (scan != -1) {
        targetVk = (ushort)(scan & 0xFF);
        int shiftState = (scan >> 8) & 0xFF;
        if ((shiftState & 1) != 0) extraMods.Add(0xA0);
        if ((shiftState & 2) != 0) extraMods.Add(0xA2);
        if ((shiftState & 4) != 0) extraMods.Add(0xA4);
      }
    }
    if (targetVk == 0 && (mods == null || mods.Length == 0)) return;
    List<ushort> allMods = new List<ushort>();
    if (mods != null) {
      for (int i = 0; i < mods.Length; i++) {
        ushort m = (ushort)mods[i];
        if (m != 0 && !allMods.Contains(m)) allMods.Add(m);
      }
    }
    foreach (ushort em in extraMods) {
      if (!allMods.Contains(em)) allMods.Add(em);
    }
    List<INPUT> list = new List<INPUT>();
    for (int i = 0; i < allMods.Count; i++) {
      list.Add(MakeKey(allMods[i], false));
    }
    if (targetVk != 0) {
      list.Add(MakeKey(targetVk, false));
      list.Add(MakeKey(targetVk, true));
    }
    for (int i = allMods.Count - 1; i >= 0; i--) {
      list.Add(MakeKey(allMods[i], true));
      heldKeys.Remove(allMods[i]);
    }
    if (targetVk != 0) heldKeys.Remove(targetVk);
    if (list.Count > 0) {
      INPUT[] arr = list.ToArray();
      SendInput((uint)arr.Length, arr, INPUT_SIZE);
    }
  }

  public static void TypeUnicode(string text) {
    if (string.IsNullOrEmpty(text)) return;
    List<INPUT> batch = new List<INPUT>(128);
    for (int i = 0; i < text.Length; i++) {
      char c = text[i];
      if (c == '\r') {
        if (i + 1 < text.Length && text[i + 1] == '\n') continue;
        batch.Add(MakeKey(0x0D, false));
        batch.Add(MakeKey(0x0D, true));
      } else if (c == '\n') {
        batch.Add(MakeKey(0x0D, false));
        batch.Add(MakeKey(0x0D, true));
      } else if (c == '\t') {
        batch.Add(MakeKey(0x09, false));
        batch.Add(MakeKey(0x09, true));
      } else {
        ushort code = (ushort)c;
        batch.Add(MakeUnicode(code, false));
        batch.Add(MakeUnicode(code, true));
      }
      if (batch.Count >= 120) {
        INPUT[] chunk = batch.ToArray();
        SendInput((uint)chunk.Length, chunk, INPUT_SIZE);
        batch.Clear();
      }
    }
    if (batch.Count > 0) {
      INPUT[] rest = batch.ToArray();
      SendInput((uint)rest.Length, rest, INPUT_SIZE);
    }
  }

  public static void ReleaseAll() {
    List<INPUT> list = new List<INPUT>();
    foreach (string b in heldMouse) {
      list.Add(MakeMouse(UpFlag(b), 0));
    }
    heldMouse.Clear();
    foreach (ushort vk in heldKeys) {
      list.Add(MakeKey(vk, true));
    }
    heldKeys.Clear();
    if (list.Count > 0) {
      INPUT[] arr = list.ToArray();
      SendInput((uint)arr.Length, arr, INPUT_SIZE);
    }
  }

  public static void ResetKeyToggles(string scopePrefix) {
    if (string.IsNullOrEmpty(scopePrefix)) {
      keyToggles.Clear();
      return;
    }
    string prefix = scopePrefix + "::";
    List<string> toRemove = new List<string>();
    foreach (string k in keyToggles.Keys) {
      if (k.StartsWith(prefix, StringComparison.Ordinal)) {
        toRemove.Add(k);
      }
    }
    for (int i = 0; i < toRemove.Count; i++) {
      keyToggles.Remove(toRemove[i]);
    }
  }

  public static bool CheckKeyState(string groupSpec, string fallbackChar, string mode, string scope) {
    string spec = (groupSpec ?? "").Trim();
    if (spec.Length == 0 && !string.IsNullOrEmpty(fallbackChar)) {
      ushort cvk = CharToVk(fallbackChar[0]);
      if (cvk > 0) spec = cvk.ToString();
    }
    if (spec.Length == 0) return false;

    string[] rawGroups = spec.Split(new char[] { ';' }, StringSplitOptions.RemoveEmptyEntries);
    if (rawGroups.Length == 0) return false;

    bool allGroupsDown = true;
    bool anyGroupPressedBit = false;
    bool allGroupsDownOrPressed = true;
    int validGroups = 0;
    int firstSingleVk = 0;

    for (int i = 0; i < rawGroups.Length; i++) {
      string[] parts = rawGroups[i].Split(new char[] { ',' }, StringSplitOptions.RemoveEmptyEntries);
      bool groupDown = false;
      bool groupPressed = false;
      int groupVkCount = 0;
      int lastVk = 0;

      for (int j = 0; j < parts.Length; j++) {
        int vk = 0;
        if (!int.TryParse(parts[j].Trim(), out vk)) continue;
        if (vk <= 0 || vk > 254) continue;
        groupVkCount++;
        lastVk = vk;
        short state = GetAsyncKeyState(vk);
        if (((int)state & 0x8000) != 0) groupDown = true;
        if (((int)state & 0x0001) != 0) groupPressed = true;
      }

      if (groupVkCount == 0) continue;
      validGroups++;
      if (validGroups == 1 && groupVkCount == 1) firstSingleVk = lastVk;
      else firstSingleVk = 0;

      if (!groupDown) allGroupsDown = false;
      if (groupPressed) anyGroupPressedBit = true;
      if (!groupDown && !groupPressed) allGroupsDownOrPressed = false;
    }

    if (validGroups == 0) return false;

    string normMode = (mode ?? "hold").Trim().ToLowerInvariant();
    if (normMode != "toggle") {
      return allGroupsDown;
    }

    string stateKey = (scope ?? "default") + "::" + spec;
    bool isLockVk = validGroups == 1 && (firstSingleVk == 0x14 || firstSingleVk == 0x90 || firstSingleVk == 0x91);
    KeyToggleEntry entry;
    if (!keyToggles.TryGetValue(stateKey, out entry)) {
      entry = new KeyToggleEntry();
      entry.WasDown = allGroupsDown;
      if (isLockVk) {
        entry.Toggled = ((int)GetKeyState(firstSingleVk) & 0x0001) != 0;
      } else {
        entry.Toggled = allGroupsDown ? true : false;
      }
      keyToggles[stateKey] = entry;
    } else {
      bool risingEdge = !entry.WasDown && (allGroupsDown || (anyGroupPressedBit && allGroupsDownOrPressed));
      if (risingEdge) {
        entry.Toggled = !entry.Toggled;
      }
      entry.WasDown = allGroupsDown;
    }

    return entry.Toggled;
  }

  public static string GetPixelHex(int x, int y) {
    IntPtr hdc = IntPtr.Zero;
    try {
      hdc = GetDC(IntPtr.Zero);
      if (hdc == IntPtr.Zero) return "#000000";
      uint pixel = GetPixel(hdc, x, y);
      if (pixel == 0xFFFFFFFFu) return "#000000";
      int r = (int)(pixel & 0xFFu);
      int g = (int)((pixel >> 8) & 0xFFu);
      int b = (int)((pixel >> 16) & 0xFFu);
      return string.Format("#{0:X2}{1:X2}{2:X2}", r, g, b);
    } catch {
      return "#000000";
    } finally {
      if (hdc != IntPtr.Zero) ReleaseDC(IntPtr.Zero, hdc);
    }
  }

  private static string GetWindowTitle(IntPtr hWnd) {
    if (hWnd == IntPtr.Zero) return "";
    try {
      int len = GetWindowTextLength(hWnd);
      if (len <= 0) return "";
      StringBuilder sb = new StringBuilder(len + 2);
      int read = GetWindowText(hWnd, sb, sb.Capacity);
      return read > 0 ? sb.ToString() : "";
    } catch {
      return "";
    }
  }

  private static string GetWindowProcessName(IntPtr hWnd) {
    if (hWnd == IntPtr.Zero) return "";
    try {
      uint pid = 0;
      GetWindowThreadProcessId(hWnd, out pid);
      if (pid == 0) return "";
      using (Process proc = Process.GetProcessById((int)pid)) {
        return proc.ProcessName ?? "";
      }
    } catch {
      return "";
    }
  }

  public static string[] GetActiveWindowInfo() {
    IntPtr hWnd = GetForegroundWindow();
    if (hWnd == IntPtr.Zero) return new string[] { "", "" };
    return new string[] { GetWindowProcessName(hWnd), GetWindowTitle(hWnd) };
  }

  public static bool FocusWindow(string query) {
    string q = (query ?? "").Trim();
    if (q.Length == 0) return false;
    string qNoExe = q.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)
      ? q.Substring(0, q.Length - 4)
      : q;
    IntPtr shellHwnd = GetShellWindow();
    IntPtr bestHwnd = IntPtr.Zero;
    int bestScore = 0;

    EnumWindowsProc callback = delegate(IntPtr hWnd, IntPtr lParam) {
      if (hWnd == IntPtr.Zero || hWnd == shellHwnd) return true;
      if (!IsWindowVisible(hWnd)) return true;
      string title = GetWindowTitle(hWnd);
      string procName = GetWindowProcessName(hWnd);
      if (string.IsNullOrWhiteSpace(title) && string.IsNullOrWhiteSpace(procName)) return true;

      int score = 0;
      bool hasTitle = !string.IsNullOrWhiteSpace(title);
      if (!string.IsNullOrEmpty(procName) && procName.Equals(qNoExe, StringComparison.OrdinalIgnoreCase)) {
        score = hasTitle ? 5 : 2;
      } else if (hasTitle && title.Equals(q, StringComparison.OrdinalIgnoreCase)) {
        score = 4;
      } else if (!string.IsNullOrEmpty(procName) && procName.IndexOf(qNoExe, StringComparison.OrdinalIgnoreCase) >= 0) {
        score = hasTitle ? 3 : 1;
      } else if (hasTitle && title.IndexOf(q, StringComparison.OrdinalIgnoreCase) >= 0) {
        score = 2;
      }

      if (score > bestScore) {
        bestScore = score;
        bestHwnd = hWnd;
      }
      return true;
    };

    EnumWindows(callback, IntPtr.Zero);
    GC.KeepAlive(callback);

    if (bestHwnd == IntPtr.Zero) return false;

    if (IsIconic(bestHwnd)) {
      ShowWindow(bestHwnd, 9);
    }

    IntPtr fg = GetForegroundWindow();
    uint dummyPid = 0;
    uint fgThread = fg != IntPtr.Zero ? GetWindowThreadProcessId(fg, out dummyPid) : 0u;
    uint curThread = GetCurrentThreadId();
    bool attached = false;
    try {
      if (fgThread != 0u && fgThread != curThread) {
        attached = AttachThreadInput(curThread, fgThread, true);
      }
      BringWindowToTop(bestHwnd);
      ShowWindow(bestHwnd, IsIconic(bestHwnd) ? 9 : 5);
      SetForegroundWindow(bestHwnd);
    } finally {
      if (attached) AttachThreadInput(curThread, fgThread, false);
    }
    return true;
  }

  public static bool WindowControl(string mode) {
    string m = (mode ?? "").Trim().ToLowerInvariant();
    if (m == "minimize_all") {
      IntPtr tray = FindWindow("Shell_TrayWnd", null);
      if (tray != IntPtr.Zero) {
        PostMessage(tray, 0x0111u, (IntPtr)419, IntPtr.Zero);
      } else {
        KeyCombo(new int[] { 0x5B }, 0x4D, "");
      }
      return true;
    }

    IntPtr fg = GetForegroundWindow();
    if (fg == IntPtr.Zero || fg == GetShellWindow()) return false;

    if (m == "maximize") {
      ShowWindow(fg, 3);
      return true;
    }
    if (m == "minimize") {
      ShowWindow(fg, 6);
      return true;
    }
    if (m == "restore") {
      ShowWindow(fg, 9);
      return true;
    }
    if (m == "close") {
      PostMessage(fg, 0x0010u, IntPtr.Zero, IntPtr.Zero);
      return true;
    }
    return false;
  }

  public static bool IsProcessRunning(string rawName) {
    string clean = (rawName ?? "").Trim();
    if (clean.Length == 0) return false;
    if (clean.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)) {
      clean = clean.Substring(0, clean.Length - 4);
    }
    try {
      Process[] exact = Process.GetProcessesByName(clean);
      if (exact != null && exact.Length > 0) {
        for (int i = 0; i < exact.Length; i++) exact[i].Dispose();
        return true;
      }
      Process[] all = Process.GetProcesses();
      bool found = false;
      for (int i = 0; i < all.Length; i++) {
        try {
          if (!found && all[i].ProcessName != null && all[i].ProcessName.Equals(clean, StringComparison.OrdinalIgnoreCase)) {
            found = true;
          }
        } catch {}
        all[i].Dispose();
      }
      return found;
    } catch {
      return false;
    }
  }

  public static int CloseProcess(string rawName, int selfPid, int serverPid) {
    string clean = (rawName ?? "").Trim();
    if (clean.Length == 0) return 0;
    if (clean.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)) {
      clean = clean.Substring(0, clean.Length - 4);
    }
    int count = 0;
    Process[] procs = null;
    try {
      procs = Process.GetProcessesByName(clean);
      if (procs == null || procs.Length == 0) {
        List<Process> matched = new List<Process>();
        Process[] all = Process.GetProcesses();
        for (int i = 0; i < all.Length; i++) {
          bool hit = false;
          try {
            hit = all[i].ProcessName != null && all[i].ProcessName.Equals(clean, StringComparison.OrdinalIgnoreCase);
          } catch {}
          if (hit) matched.Add(all[i]);
          else all[i].Dispose();
        }
        procs = matched.ToArray();
      }
      for (int i = 0; i < procs.Length; i++) {
        Process p = procs[i];
        try {
          if (p.Id <= 4 || p.Id == selfPid || p.Id == serverPid) continue;
          bool closedGracefully = false;
          try {
            if (p.MainWindowHandle != IntPtr.Zero && p.CloseMainWindow()) {
              closedGracefully = p.WaitForExit(350);
            }
          } catch {}
          if (!closedGracefully && !p.HasExited) {
            p.Kill();
          }
          count++;
        } catch {
        } finally {
          p.Dispose();
        }
      }
    } catch {}
    return count;
  }

  public static string GetClipboardText() {
    if (!IsClipboardFormatAvailable(13u)) return "";
    for (int retry = 0; retry < 5; retry++) {
      if (OpenClipboard(IntPtr.Zero)) {
        try {
          IntPtr handle = GetClipboardData(13u);
          if (handle == IntPtr.Zero) return "";
          IntPtr ptr = GlobalLock(handle);
          if (ptr == IntPtr.Zero) return "";
          try {
            return Marshal.PtrToStringUni(ptr) ?? "";
          } finally {
            GlobalUnlock(handle);
          }
        } finally {
          CloseClipboard();
        }
      }
      Thread.Sleep(10);
    }
    return "";
  }

  public static bool SetClipboardText(string text) {
    string val = text ?? "";
    int byteCount = (val.Length + 1) * 2;
    for (int retry = 0; retry < 5; retry++) {
      if (OpenClipboard(IntPtr.Zero)) {
        IntPtr hGlobal = IntPtr.Zero;
        try {
          EmptyClipboard();
          hGlobal = GlobalAlloc(0x0042u, (UIntPtr)byteCount);
          if (hGlobal == IntPtr.Zero) return false;
          IntPtr target = GlobalLock(hGlobal);
          if (target == IntPtr.Zero) return false;
          try {
            if (val.Length > 0) {
              Marshal.Copy(val.ToCharArray(), 0, target, val.Length);
            }
            Marshal.WriteInt16(target, val.Length * 2, 0);
          } finally {
            GlobalUnlock(hGlobal);
          }
          IntPtr res = SetClipboardData(13u, hGlobal);
          if (res != IntPtr.Zero) {
            hGlobal = IntPtr.Zero;
            return true;
          }
          return false;
        } finally {
          if (hGlobal != IntPtr.Zero) GlobalFree(hGlobal);
          CloseClipboard();
        }
      }
      Thread.Sleep(10);
    }
    return false;
  }

  public static bool ClearClipboard() {
    for (int retry = 0; retry < 5; retry++) {
      if (OpenClipboard(IntPtr.Zero)) {
        try {
          return EmptyClipboard();
        } finally {
          CloseClipboard();
        }
      }
      Thread.Sleep(10);
    }
    return false;
  }

  public static int ToggleEndpointMute(int flow) {
    ISDMMDeviceEnumerator en = null;
    try {
      Guid clsid = new Guid("BCDE0395-E52F-467C-8E3D-C4579291692E");
      Guid iidEn = typeof(ISDMMDeviceEnumerator).GUID;
      object eo;
      if (CoCreateInstance(ref clsid, IntPtr.Zero, 23u, ref iidEn, out eo) != 0 || eo == null) return -1;
      en = (ISDMMDeviceEnumerator)eo;
      int nextMute = -1;
      int[] roles = flow == 1 ? new int[] { 0, 2 } : new int[] { 1 };
      for (int i = 0; i < roles.Length; i++) {
        ISDMMDevice dev = null;
        object o = null;
        try {
          if (en.GetDefaultAudioEndpoint(flow, roles[i], out dev) != 0 || dev == null) continue;
          Guid iid = typeof(ISDAudioEndpointVolume).GUID;
          if (dev.Activate(ref iid, 23u, IntPtr.Zero, out o) != 0 || o == null) continue;
          ISDAudioEndpointVolume ep = (ISDAudioEndpointVolume)o;
          if (nextMute == -1) {
            bool cur;
            if (ep.GetMute(out cur) != 0) continue;
            nextMute = cur ? 0 : 1;
          }
          Guid ctxGuid = Guid.Empty;
          ep.SetMute(nextMute == 1, ref ctxGuid);
        } finally {
          if (o != null) Marshal.ReleaseComObject(o);
          if (dev != null) Marshal.ReleaseComObject(dev);
        }
      }
      return nextMute;
    } catch {
      return -1;
    } finally {
      if (en != null) Marshal.ReleaseComObject(en);
    }
  }

  public static int SetSpeakerVolume(int pct) {
    int clamped = Math.Max(0, Math.Min(100, pct));
    ISDMMDeviceEnumerator en = null;
    ISDMMDevice dev = null;
    object o = null;
    try {
      Guid clsid = new Guid("BCDE0395-E52F-467C-8E3D-C4579291692E");
      Guid iidEn = typeof(ISDMMDeviceEnumerator).GUID;
      object eo;
      if (CoCreateInstance(ref clsid, IntPtr.Zero, 23u, ref iidEn, out eo) != 0 || eo == null) return -1;
      en = (ISDMMDeviceEnumerator)eo;
      if (en.GetDefaultAudioEndpoint(0, 1, out dev) != 0 || dev == null) return -1;
      Guid iid = typeof(ISDAudioEndpointVolume).GUID;
      if (dev.Activate(ref iid, 23u, IntPtr.Zero, out o) != 0 || o == null) return -1;
      ISDAudioEndpointVolume ep = (ISDAudioEndpointVolume)o;
      Guid ctxGuid = Guid.Empty;
      ep.SetMasterVolumeLevelScalar(clamped / 100.0f, ref ctxGuid);
      if (clamped > 0) ep.SetMute(false, ref ctxGuid);
      return clamped;
    } catch {
      return -1;
    } finally {
      if (o != null) Marshal.ReleaseComObject(o);
      if (dev != null) Marshal.ReleaseComObject(dev);
      if (en != null) Marshal.ReleaseComObject(en);
    }
  }

  public static int StepSpeakerVolume(int deltaPct) {
    ISDMMDeviceEnumerator en = null;
    ISDMMDevice dev = null;
    object o = null;
    try {
      Guid clsid = new Guid("BCDE0395-E52F-467C-8E3D-C4579291692E");
      Guid iidEn = typeof(ISDMMDeviceEnumerator).GUID;
      object eo;
      if (CoCreateInstance(ref clsid, IntPtr.Zero, 23u, ref iidEn, out eo) != 0 || eo == null) return -1;
      en = (ISDMMDeviceEnumerator)eo;
      if (en.GetDefaultAudioEndpoint(0, 1, out dev) != 0 || dev == null) return -1;
      Guid iid = typeof(ISDAudioEndpointVolume).GUID;
      if (dev.Activate(ref iid, 23u, IntPtr.Zero, out o) != 0 || o == null) return -1;
      ISDAudioEndpointVolume ep = (ISDAudioEndpointVolume)o;
      float cur = 0.5f;
      if (ep.GetMasterVolumeLevelScalar(out cur) != 0) return -1;
      int next = Math.Max(0, Math.Min(100, (int)Math.Round(cur * 100.0f) + deltaPct));
      Guid ctxGuid = Guid.Empty;
      ep.SetMasterVolumeLevelScalar(next / 100.0f, ref ctxGuid);
      if (deltaPct > 0 && next > 0) ep.SetMute(false, ref ctxGuid);
      return next;
    } catch {
      return -1;
    } finally {
      if (o != null) Marshal.ReleaseComObject(o);
      if (dev != null) Marshal.ReleaseComObject(dev);
      if (en != null) Marshal.ReleaseComObject(en);
    }
  }
}
'@

$ser = New-Object System.Web.Script.Serialization.JavaScriptSerializer
$ser.MaxJsonLength = 4194304

[Console]::Out.WriteLine('{"ready":true}')
[Console]::Out.Flush()

while ($null -ne ($line = [Console]::In.ReadLine())) {
  $trimmed = $line.Trim()
  if (-not $trimmed) { continue }
  $reqId = 0
  try {
    $cmd = $ser.DeserializeObject($trimmed)
    $reqId = [int]$cmd['id']
    $op = [string]$cmd['op']
    $resp = @{ id = $reqId; ok = $true }

    switch ($op) {
      'cursor' {
        $info = [SDWin32]::GetCursorInfo()
        $resp['x'] = $info[0]
        $resp['y'] = $info[1]
        $resp['screenWidth'] = $info[2]
        $resp['screenHeight'] = $info[3]
        $resp['colorHex'] = [SDWin32]::GetPixelHex($info[0], $info[1])
      }
      'get_pixel' {
        $px = [int]$cmd['x']
        $py = [int]$cmd['y']
        $resp['x'] = $px
        $resp['y'] = $py
        $resp['colorHex'] = [SDWin32]::GetPixelHex($px, $py)
      }
      'get_active_window' {
        $aw = [SDWin32]::GetActiveWindowInfo()
        $resp['processName'] = $aw[0]
        $resp['title'] = $aw[1]
      }
      'focus_window' {
        $resp['focused'] = [SDWin32]::FocusWindow([string]$cmd['query'])
      }
      'window_control' {
        $resp['applied'] = [SDWin32]::WindowControl([string]$cmd['mode'])
      }
      'play_beep' {
        $rawFreq = if ($null -ne $cmd['frequency']) { [int]$cmd['frequency'] } else { 800 }
        $rawDur = if ($null -ne $cmd['durationMs']) { [int]$cmd['durationMs'] } else { 200 }
        $freq = [Math]::Max(200, [Math]::Min(2000, $rawFreq))
        $dur = [Math]::Max(50, [Math]::Min(1500, $rawDur))
        try {
          [Console]::Beep($freq, $dur)
        } catch {
          try { [System.Media.SystemSounds]::Beep.Play() } catch {}
        }
      }
      'is_process_running' {
        $resp['running'] = [SDWin32]::IsProcessRunning([string]$cmd['name'])
      }
      'close_process' {
        $resp['closedCount'] = [SDWin32]::CloseProcess([string]$cmd['processName'], $PID, [int]$cmd['serverPid'])
      }
      'get_clipboard_text' {
        $resp['text'] = [SDWin32]::GetClipboardText()
      }
      'set_clipboard_text' {
        $resp['copied'] = [SDWin32]::SetClipboardText([string]$cmd['text'])
      }
      'clear_clipboard' {
        $resp['cleared'] = [SDWin32]::ClearClipboard()
      }
      'mic_mute_toggle' {
        $mRes = [SDWin32]::ToggleEndpointMute(1)
        $resp['muted'] = ($mRes -eq 1)
        $resp['status'] = $mRes
      }
      'audio_volume_set' {
        $resp['level'] = [SDWin32]::SetSpeakerVolume([int]$cmd['value'])
      }
      'audio_volume_step' {
        $resp['level'] = [SDWin32]::StepSpeakerVolume([int]$cmd['delta'])
      }
      'screenshot_save' {
        $pics = [Environment]::GetFolderPath('MyPictures')
        if (-not $pics) { $pics = Join-Path $env:USERPROFILE 'Pictures' }
        $dir = Join-Path $pics 'SirinduzDeck'
        if (-not (Test-Path -LiteralPath $dir)) {
          New-Item -ItemType Directory -Path $dir -Force | Out-Null
        }
        $stamp = (Get-Date).ToString('yyyy-MM-dd_HH-mm-ss-fff')
        $filePath = Join-Path $dir ('SirinduzDeck_' + $stamp + '.png')
        $bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
        $bmp = New-Object System.Drawing.Bitmap($bounds.Width, $bounds.Height)
        $gfx = [System.Drawing.Graphics]::FromImage($bmp)
        try {
          $gfx.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
          $bmp.Save($filePath, [System.Drawing.Imaging.ImageFormat]::Png)
        } finally {
          $gfx.Dispose()
          $bmp.Dispose()
        }
        $resp['path'] = $filePath
      }
      'mouse_move' {
        $pos = [SDWin32]::MoveCursor([int]$cmd['x'], [int]$cmd['y'], [bool]$cmd['relative'])
        $resp['x'] = $pos[0]
        $resp['y'] = $pos[1]
      }
      'mouse_down' {
        [SDWin32]::MouseDown([string]$cmd['button'])
      }
      'mouse_up' {
        [SDWin32]::MouseUp([string]$cmd['button'])
      }
      'mouse_click' {
        [SDWin32]::MouseClick([string]$cmd['button'], [bool]$cmd['double'], [bool]$cmd['moveFirst'], [int]$cmd['x'], [int]$cmd['y'])
      }
      'mouse_scroll' {
        [SDWin32]::MouseScroll([int]$cmd['delta'])
      }
      'key_combo' {
        $rawMods = $cmd['mods']
        $mods = @()
        if ($null -ne $rawMods) { foreach ($m in $rawMods) { $mods += [int]$m } }
        [SDWin32]::KeyCombo([int[]]$mods, [int]$cmd['vk'], [string]$cmd['ch'])
      }
      'key_down' {
        $rawVks = $cmd['vks']
        $vks = @()
        if ($null -ne $rawVks) { foreach ($v in $rawVks) { $vks += [int]$v } }
        if ($vks.Count -eq 0 -and $cmd['ch']) {
          $cvk = [int][SDWin32]::CharToVk(([string]$cmd['ch'])[0])
          if ($cvk -gt 0) { $vks += $cvk }
        }
        [SDWin32]::KeyDown([int[]]$vks)
      }
      'key_up' {
        $rawVks = $cmd['vks']
        $vks = @()
        if ($null -ne $rawVks) { foreach ($v in $rawVks) { $vks += [int]$v } }
        if ($vks.Count -eq 0 -and $cmd['ch'] -and -not [bool]$cmd['all']) {
          $cvk = [int][SDWin32]::CharToVk(([string]$cmd['ch'])[0])
          if ($cvk -gt 0) { $vks += $cvk }
        }
        [SDWin32]::KeyUp([int[]]$vks, [bool]$cmd['all'])
      }
      'type_text' {
        [SDWin32]::TypeUnicode([string]$cmd['text'])
      }
      'check_key_state' {
        $resp['pressed'] = [SDWin32]::CheckKeyState([string]$cmd['groups'], [string]$cmd['ch'], [string]$cmd['mode'], [string]$cmd['scope'])
      }
      'reset_key_toggles' {
        [SDWin32]::ResetKeyToggles([string]$cmd['scope'])
      }
      'release_all' {
        [SDWin32]::ReleaseAll()
      }
      'shutdown' {
        [SDWin32]::ReleaseAll()
        [Console]::Out.WriteLine($ser.Serialize($resp))
        [Console]::Out.Flush()
        break
      }
      default {
        $resp['ok'] = $false
        $resp['error'] = 'Bilinmeyen islem: ' + $op
      }
    }
    [Console]::Out.WriteLine($ser.Serialize($resp))
    [Console]::Out.Flush()
  } catch {
    $errResp = @{ id = $reqId; ok = $false; error = $_.Exception.Message }
    [Console]::Out.WriteLine($ser.Serialize($errResp))
    [Console]::Out.Flush()
  }
}
[SDWin32]::ReleaseAll()
`;

const VK_MAP = {
  ctrl: 0xA2,
  control: 0xA2,
  lctrl: 0xA2,
  rctrl: 0xA3,
  shift: 0xA0,
  lshift: 0xA0,
  rshift: 0xA1,
  alt: 0xA4,
  lalt: 0xA4,
  ralt: 0xA5,
  altgr: 0xA5,
  altgraph: 0xA5,
  win: 0x5B,
  windows: 0x5B,
  meta: 0x5B,
  cmd: 0x5B,
  command: 0x5B,
  lwin: 0x5B,
  rwin: 0x5C,
  enter: 0x0D,
  return: 0x0D,
  space: 0x20,
  bosluk: 0x20,
  'boşluk': 0x20,
  tab: 0x09,
  esc: 0x1B,
  escape: 0x1B,
  backspace: 0x08,
  back: 0x08,
  delete: 0x2E,
  del: 0x2E,
  insert: 0x2D,
  ins: 0x2D,
  home: 0x24,
  end: 0x23,
  pageup: 0x21,
  pgup: 0x21,
  pagedown: 0x22,
  pgdn: 0x22,
  up: 0x26,
  yukari: 0x26,
  'yukarı': 0x26,
  down: 0x28,
  asagi: 0x28,
  'aşağı': 0x28,
  left: 0x25,
  sol: 0x25,
  right: 0x27,
  sag: 0x27,
  'sağ': 0x27,
  capslock: 0x14,
  caps: 0x14,
  numlock: 0x90,
  scrolllock: 0x91,
  printscreen: 0x2C,
  prtsc: 0x2C,
  snapshot: 0x2C,
  pause: 0x13,
  apps: 0x5D,
  menu: 0x5D,
  volumeup: 0xAF,
  volumedown: 0xAE,
  volumemute: 0xAD,
  mute: 0xAD,
  mediaplaypause: 0xB3,
  medianext: 0xB0,
  mediaprev: 0xB1,
  mediastop: 0xB2,
  plus: 0xBB,
  '=': 0xBB,
  minus: 0xBD,
  '-': 0xBD,
  comma: 0xBC,
  ',': 0xBC,
  period: 0xBE,
  '.': 0xBE,
  slash: 0xBF,
  '/': 0xBF,
  semicolon: 0xBA,
  ';': 0xBA,
  quote: 0xDE,
  "'": 0xDE,
  '[': 0xDB,
  ']': 0xDD,
  '\\': 0xDC,
  '`': 0xC0,
};

for (let i = 1; i <= 24; i++) {
  VK_MAP[`f${i}`] = 0x6F + i;
}
for (let i = 0; i <= 9; i++) {
  VK_MAP[String(i)] = 0x30 + i;
  VK_MAP[`numpad${i}`] = 0x60 + i;
  VK_MAP[`num${i}`] = 0x60 + i;
}
for (let c = 65; c <= 90; c++) {
  VK_MAP[String.fromCharCode(c).toLowerCase()] = c;
}

const MODIFIER_VKS = new Set([0xA2, 0xA3, 0xA0, 0xA1, 0xA4, 0xA5, 0x5B, 0x5C]);

function resolveSingleToken(rawToken) {
  const token = String(rawToken || '').trim();
  if (!token) return { vk: 0, ch: '' };
  const lower = token.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(VK_MAP, lower)) {
    return { vk: VK_MAP[lower], ch: '' };
  }
  if (token.length === 1) {
    const upper = token.toUpperCase().charCodeAt(0);
    if (upper >= 65 && upper <= 90) return { vk: upper, ch: '' };
    if (upper >= 48 && upper <= 57) return { vk: upper, ch: '' };
    return { vk: 0, ch: token };
  }
  return { vk: 0, ch: token[0] };
}

function parseKeyCombo(spec) {
  const raw = String(spec || '').trim();
  if (!raw) return { mods: [], vk: 0, ch: '', allVks: [] };
  if (raw === '+') return { mods: [], vk: 0xBB, ch: '+', allVks: [0xBB] };
  const parts = raw
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean);
  const mods = [];
  const allVks = [];
  let mainVk = 0;
  let mainCh = '';

  parts.forEach((part, idx) => {
    const resolved = resolveSingleToken(part);
    const isLast = idx === parts.length - 1;
    if (resolved.vk && MODIFIER_VKS.has(resolved.vk) && !isLast) {
      mods.push(resolved.vk);
      allVks.push(resolved.vk);
    } else if (isLast) {
      mainVk = resolved.vk;
      mainCh = resolved.ch;
      if (resolved.vk) allVks.push(resolved.vk);
    } else if (resolved.vk) {
      mods.push(resolved.vk);
      allVks.push(resolved.vk);
    }
  });

  return { mods, vk: mainVk, ch: mainCh, allVks };
}

const KEY_STATE_GROUPS = {
  ctrl: [0x11, 0xA2, 0xA3],
  control: [0x11, 0xA2, 0xA3],
  lctrl: [0xA2],
  rctrl: [0xA3],
  shift: [0x10, 0xA0, 0xA1],
  lshift: [0xA0],
  rshift: [0xA1],
  alt: [0x12, 0xA4, 0xA5],
  lalt: [0xA4],
  ralt: [0xA5],
  altgr: [0xA5],
  altgraph: [0xA5],
  win: [0x5B, 0x5C],
  windows: [0x5B, 0x5C],
  meta: [0x5B, 0x5C],
  cmd: [0x5B, 0x5C],
  command: [0x5B, 0x5C],
  lwin: [0x5B],
  rwin: [0x5C],
  mouseleft: [0x01],
  lbutton: [0x01],
  mb_left: [0x01],
  mouseright: [0x02],
  rbutton: [0x02],
  mb_right: [0x02],
  mousemiddle: [0x04],
  mbutton: [0x04],
  mb_middle: [0x04],
  mousex1: [0x05],
  xbutton1: [0x05],
  mouse4: [0x05],
  mousex2: [0x06],
  xbutton2: [0x06],
  mouse5: [0x06],
  numpadmultiply: [0x6A],
  multiply: [0x6A],
  'num*': [0x6A],
  numpadadd: [0x6B],
  add: [0x6B],
  'num+': [0x6B],
  numpadsubtract: [0x6D],
  subtract: [0x6D],
  'num-': [0x6D],
  numpaddecimal: [0x6E],
  decimal: [0x6E],
  'num.': [0x6E],
  numpaddivide: [0x6F],
  divide: [0x6F],
  'num/': [0x6F],
};

function expandVkForState(vk) {
  const n = Number(vk);
  if (!Number.isFinite(n) || n <= 0 || n > 254) return null;
  const code = Math.round(n);
  if (code === 0x10) return [0x10, 0xA0, 0xA1];
  if (code === 0x11) return [0x11, 0xA2, 0xA3];
  if (code === 0x12) return [0x12, 0xA4, 0xA5];
  return [code];
}

function parseExplicitVkCode(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const n = Math.round(raw);
    return n > 0 && n <= 254 ? n : 0;
  }
  const s = String(raw == null ? '' : raw).trim();
  if (!s) return 0;
  if (/^0x[0-9a-f]{1,2}$/i.test(s)) {
    const n = parseInt(s, 16);
    return n > 0 && n <= 254 ? n : 0;
  }
  if (/^\d{1,3}$/.test(s)) {
    const n = parseInt(s, 10);
    return n > 0 && n <= 254 ? n : 0;
  }
  return 0;
}

function resolveKeyStateToken(rawToken) {
  const trimmed = String(rawToken || '').trim();
  if (!trimmed) return { vks: null, ch: '' };
  const cleaned = trimmed.replace(/^vk_/i, '');
  const lower = cleaned.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(KEY_STATE_GROUPS, lower)) {
    return { vks: KEY_STATE_GROUPS[lower], ch: '' };
  }
  if (/^0x[0-9a-f]{1,2}$/i.test(cleaned) || /^\d{2,3}$/.test(cleaned)) {
    const numVk = /^0x/i.test(cleaned) ? parseInt(cleaned, 16) : parseInt(cleaned, 10);
    if (numVk > 0 && numVk <= 254) {
      return { vks: expandVkForState(numVk), ch: '' };
    }
  }
  if (Object.prototype.hasOwnProperty.call(VK_MAP, lower)) {
    return { vks: [VK_MAP[lower]], ch: '' };
  }
  if (cleaned.length === 1) {
    const upper = cleaned.toUpperCase().charCodeAt(0);
    if ((upper >= 65 && upper <= 90) || (upper >= 48 && upper <= 57)) {
      return { vks: [upper], ch: '' };
    }
    return { vks: null, ch: cleaned };
  }
  return { vks: null, ch: '' };
}

function resolveKeyStateSpec(p) {
  const rawName = String(p.key ?? p.keyName ?? p.keys ?? p.value ?? '').trim();
  const explicitVk = parseExplicitVkCode(p.keyCode ?? p.vk);

  if (rawName) {
    if (rawName === '+') {
      return { groups: String(0xBB), ch: '' };
    }
    if (rawName.includes('+')) {
      const parts = rawName.split('+').map((x) => x.trim()).filter(Boolean);
      const groupList = [];
      let fallbackCh = '';
      for (let i = 0; i < parts.length; i++) {
        const res = resolveKeyStateToken(parts[i]);
        if (res.vks && res.vks.length) {
          groupList.push(res.vks.join(','));
        } else if (res.ch && !fallbackCh) {
          fallbackCh = res.ch;
        }
      }
      if (groupList.length > 0) {
        return { groups: groupList.join(';'), ch: '' };
      }
      if (explicitVk > 0) {
        return { groups: expandVkForState(explicitVk).join(','), ch: '' };
      }
      return { groups: '', ch: fallbackCh };
    }

    const single = resolveKeyStateToken(rawName);
    if (single.vks && single.vks.length) {
      return { groups: single.vks.join(','), ch: '' };
    }
    if (explicitVk > 0) {
      return { groups: expandVkForState(explicitVk).join(','), ch: '' };
    }
    if (single.ch) {
      return { groups: '', ch: single.ch };
    }
  }

  if (explicitVk > 0) {
    return { groups: expandVkForState(explicitVk).join(','), ch: '' };
  }

  return { groups: '', ch: '' };
}

function abortableSleep(ms, signal) {
  const duration = Math.max(0, Math.round(Number(ms) || 0));
  if (duration <= 0) {
    if (signal && signal.aborted) {
      const err = new Error('Makro durduruldu');
      err.code = 'ABORTED';
      throw err;
    }
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    if (signal && signal.aborted) {
      const err = new Error('Makro durduruldu');
      err.code = 'ABORTED';
      return reject(err);
    }
    let timer = null;
    const onAbort = () => {
      if (timer) clearTimeout(timer);
      const err = new Error('Makro durduruldu');
      err.code = 'ABORTED';
      reject(err);
    };
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
    timer = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, duration);
  });
}

function clampNum(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function resolvePsExe() {
  if (process.arch === 'ia32' && process.env.PROCESSOR_ARCHITEW6432) {
    return path.join(
      process.env.SystemRoot || 'C:\\Windows',
      'sysnative',
      'WindowsPowerShell',
      'v1.0',
      'powershell.exe'
    );
  }
  return 'powershell.exe';
}

function parseHexColor(raw) {
  const s = String(raw || '').trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(s)) {
    return {
      r: parseInt(s[0] + s[0], 16),
      g: parseInt(s[1] + s[1], 16),
      b: parseInt(s[2] + s[2], 16),
    };
  }
  if (/^[0-9a-fA-F]{6}$/.test(s)) {
    return {
      r: parseInt(s.slice(0, 2), 16),
      g: parseInt(s.slice(2, 4), 16),
      b: parseInt(s.slice(4, 6), 16),
    };
  }
  return { r: 0, g: 0, b: 0 };
}

function parseClockMinutes(raw) {
  const m = /^(\d{1,2})\s*:\s*(\d{1,2})$/.exec(String(raw || '').trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

function cleanProcessName(raw) {
  const base = path.basename(String(raw || '').trim());
  return base.toLowerCase().replace(/\.exe$/i, '').trim();
}

const CONTROL_CATEGORIES = [
  { id: 'media_audio', label: 'Medya ve Ses' },
  { id: 'brightness', label: 'Ekran Parlaklığı' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'power', label: 'Güç ve Oturum' },
  { id: 'windows', label: 'Windows Kısayolları' },
  { id: 'window', label: 'Pencere ve Sanal Masaüstü' },
  { id: 'edit', label: 'Düzenleme ve Belge' },
  { id: 'keys', label: 'Temel Tuşlar' },
  { id: 'browser', label: 'Tarayıcı' },
  { id: 'web', label: 'Web Siteleri' },
  { id: 'apps', label: 'Uygulamalar' },
  { id: 'tools', label: 'Ekran Görüntüsü ve Araçlar' },
  { id: 'folders', label: 'Klasörler' },
  { id: 'settings', label: 'Windows Ayarları' },
  { id: 'admin', label: 'Sistem ve Yönetim Araçları' },
  { id: 'info', label: 'Sistem Bilgisi ve Ağ' },
  { id: 'quick_type', label: 'Hızlı Metin Yazdır' },
  { id: 'ppt', label: 'PowerPoint Sunum' },
  { id: 'mouse', label: 'Fare ve Kaydırma' },
  { id: 'vscode', label: 'VS Code' },
  { id: 'other', label: 'Diğer' },
];

const CONTROL_ACTION_CATALOG = [
  { id: 'play_pause', label: 'Oynat / Duraklat', category: 'media_audio' },
  { id: 'next', label: 'Sonraki Parça', category: 'media_audio' },
  { id: 'prev', label: 'Önceki Parça', category: 'media_audio' },
  { id: 'media_stop', label: 'Medyayı Durdur', category: 'media_audio' },
  { id: 'vol_up', label: 'Sesi Artır', category: 'media_audio' },
  { id: 'vol_down', label: 'Sesi Azalt', category: 'media_audio' },
  { id: 'tool_mute', label: 'Sesi Kapat / Aç', category: 'media_audio' },
  { id: 'mic_mute', label: 'Mikrofonu Kapat / Aç', category: 'media_audio' },
  { id: 'vol_up5', label: 'Ses +%5', category: 'media_audio' },
  { id: 'vol_down5', label: 'Ses -%5', category: 'media_audio' },
  { id: 'vol_min', label: 'Ses %0', category: 'media_audio' },
  { id: 'vol_max', label: 'Ses %100', category: 'media_audio' },
  { id: 'vol_set', label: 'Ses Seviyesi Ayarla (%)', category: 'media_audio', hasValue: true },

  { id: 'bright_up', label: 'Parlaklık +%5', category: 'brightness' },
  { id: 'bright_down', label: 'Parlaklık -%5', category: 'brightness' },
  { id: 'bright_min', label: 'Parlaklık %0', category: 'brightness' },
  { id: 'bright_mid', label: 'Parlaklık %50', category: 'brightness' },
  { id: 'bright_max', label: 'Parlaklık %100', category: 'brightness' },
  { id: 'bright_set', label: 'Parlaklık Ayarla (%)', category: 'brightness', hasValue: true },

  { id: 'yt_play', label: 'YouTube Oynat / Duraklat', category: 'youtube' },
  { id: 'yt_seek_back', label: 'YouTube 10 sn Geri', category: 'youtube' },
  { id: 'yt_seek_fwd', label: 'YouTube 10 sn İleri', category: 'youtube' },
  { id: 'yt_prev', label: 'YouTube Önceki Video', category: 'youtube' },
  { id: 'yt_next', label: 'YouTube Sonraki Video', category: 'youtube' },
  { id: 'yt_subs', label: 'YouTube Altyazı', category: 'youtube' },
  { id: 'yt_fullscreen', label: 'YouTube Tam Ekran', category: 'youtube' },
  { id: 'yt_theater', label: 'YouTube Sinema Modu', category: 'youtube' },
  { id: 'yt_mute', label: 'YouTube Sessiz', category: 'youtube' },

  { id: 'lock', label: 'Bilgisayarı Kilitle', category: 'power' },
  { id: 'sleep', label: 'Uyku Modu', category: 'power' },
  { id: 'hibernate', label: 'Hazırda Beklet', category: 'power' },
  { id: 'monitor_off', label: 'Ekranı Kapat', category: 'power' },
  { id: 'keep_awake', label: 'Uyanık Tut Aç / Kapat', category: 'power' },
  { id: 'shutdown', label: 'Bilgisayarı Kapat', category: 'power' },
  { id: 'restart', label: 'Yeniden Başlat', category: 'power' },
  { id: 'signout', label: 'Oturumu Kapat', category: 'power' },
  { id: 'shutdown_30', label: '30 dk Sonra Kapat', category: 'power' },
  { id: 'shutdown_cancel', label: 'Planlı Kapatmayı İptal Et', category: 'power' },

  { id: 'start_menu', label: 'Başlat Menüsü', category: 'windows' },
  { id: 'show_desktop', label: 'Masaüstünü Göster', category: 'windows' },
  { id: 'task_view', label: 'Görev Görünümü', category: 'windows' },
  { id: 'minimize_all', label: 'Tüm Pencereleri Küçült', category: 'windows' },
  { id: 'restore_all', label: 'Küçültülenleri Geri Yükle', category: 'windows' },
  { id: 'win_search', label: 'Windows Arama', category: 'windows' },
  { id: 'action_center', label: 'Hızlı Ayarlar / İşlem Merkezi', category: 'windows' },
  { id: 'notifications', label: 'Bildirim Merkezi', category: 'windows' },
  { id: 'win_settings', label: 'Windows Ayarları', category: 'windows' },
  { id: 'run_dialog', label: 'Çalıştır (Win+R)', category: 'windows' },
  { id: 'widgets', label: 'Araçlar (Widgets)', category: 'windows' },
  { id: 'emoji', label: 'Emoji Paneli', category: 'windows' },
  { id: 'clipboard_hist', label: 'Pano Geçmişi', category: 'windows' },
  { id: 'snap_layouts', label: 'Pencere Düzenleri (Snap)', category: 'windows' },
  { id: 'project', label: 'Ekran Yansıt (Win+P)', category: 'windows' },
  { id: 'cast', label: 'Kablosuz Ekran (Win+K)', category: 'windows' },
  { id: 'game_bar', label: 'Xbox Game Bar', category: 'windows' },
  { id: 'quick_link', label: 'Hızlı Bağlantı Menüsü (Win+X)', category: 'windows' },

  { id: 'win_left', label: 'Pencereyi Sola Yasla', category: 'window' },
  { id: 'win_right', label: 'Pencereyi Sağa Yasla', category: 'window' },
  { id: 'win_up', label: 'Pencereyi Büyüt / Yukarı Yasla', category: 'window' },
  { id: 'win_down', label: 'Pencereyi Küçült / Aşağı Yasla', category: 'window' },
  { id: 'move_mon_left', label: 'Sol Monitöre Taşı', category: 'window' },
  { id: 'move_mon_right', label: 'Sağ Monitöre Taşı', category: 'window' },
  { id: 'alt_tab', label: 'Pencere Değiştir (Alt+Tab)', category: 'window' },
  { id: 'alt_tab_back', label: 'Önceki Pencere (Alt+Shift+Tab)', category: 'window' },
  { id: 'new_desktop', label: 'Yeni Sanal Masaüstü', category: 'window' },
  { id: 'desktop_left', label: 'Önceki Sanal Masaüstü', category: 'window' },
  { id: 'desktop_right', label: 'Sonraki Sanal Masaüstü', category: 'window' },
  { id: 'close_desktop', label: 'Sanal Masaüstünü Kapat', category: 'window' },
  { id: 'fullscreen', label: 'Tam Ekran (F11)', category: 'window' },
  { id: 'close_window', label: 'Pencereyi Kapat (Alt+F4)', category: 'window' },

  { id: 'copy', label: 'Kopyala (Ctrl+C)', category: 'edit' },
  { id: 'paste', label: 'Yapıştır (Ctrl+V)', category: 'edit' },
  { id: 'cut', label: 'Kes (Ctrl+X)', category: 'edit' },
  { id: 'paste_plain', label: 'Biçimsiz Yapıştır (Ctrl+Shift+V)', category: 'edit' },
  { id: 'undo', label: 'Geri Al (Ctrl+Z)', category: 'edit' },
  { id: 'redo', label: 'Yinele (Ctrl+Y)', category: 'edit' },
  { id: 'select_all', label: 'Tümünü Seç (Ctrl+A)', category: 'edit' },
  { id: 'save', label: 'Kaydet (Ctrl+S)', category: 'edit' },
  { id: 'find', label: 'Bul (Ctrl+F)', category: 'edit' },
  { id: 'replace', label: 'Değiştir (Ctrl+H)', category: 'edit' },
  { id: 'print', label: 'Yazdır (Ctrl+P)', category: 'edit' },
  { id: 'new_doc', label: 'Yeni Belge (Ctrl+N)', category: 'edit' },
  { id: 'open_doc', label: 'Belge Aç (Ctrl+O)', category: 'edit' },
  { id: 'bold', label: 'Kalın (Ctrl+B)', category: 'edit' },
  { id: 'italic', label: 'İtalik (Ctrl+I)', category: 'edit' },
  { id: 'underline', label: 'Altı Çizili (Ctrl+U)', category: 'edit' },

  { id: 'esc', label: 'ESC', category: 'keys' },
  { id: 'key_enter', label: 'Enter', category: 'keys' },
  { id: 'key_backspace', label: 'Backspace', category: 'keys' },
  { id: 'key_delete', label: 'Delete', category: 'keys' },
  { id: 'key_tab', label: 'Tab', category: 'keys' },
  { id: 'key_space', label: 'Boşluk (Space)', category: 'keys' },
  { id: 'key_up', label: 'Yukarı Ok', category: 'keys' },
  { id: 'key_down', label: 'Aşağı Ok', category: 'keys' },
  { id: 'key_left', label: 'Sol Ok', category: 'keys' },
  { id: 'key_right', label: 'Sağ Ok', category: 'keys' },
  { id: 'key_home', label: 'Home', category: 'keys' },
  { id: 'key_end', label: 'End', category: 'keys' },
  { id: 'key_pgup', label: 'Page Up', category: 'keys' },
  { id: 'key_pgdn', label: 'Page Down', category: 'keys' },

  { id: 'tab_new', label: 'Yeni Sekme', category: 'browser' },
  { id: 'tab_close', label: 'Sekmeyi Kapat', category: 'browser' },
  { id: 'tab_reopen', label: 'Kapatılan Sekmeyi Aç', category: 'browser' },
  { id: 'tab_prev', label: 'Önceki Sekme', category: 'browser' },
  { id: 'tab_next', label: 'Sonraki Sekme', category: 'browser' },
  { id: 'tab_first', label: 'İlk Sekme', category: 'browser' },
  { id: 'tab_last', label: 'Son Sekme', category: 'browser' },
  { id: 'nav_back', label: 'Tarayıcı Geri', category: 'browser' },
  { id: 'nav_forward', label: 'Tarayıcı İleri', category: 'browser' },
  { id: 'reload', label: 'Sayfayı Yenile (F5)', category: 'browser' },
  { id: 'hard_reload', label: 'Önbelleksiz Yenile (Ctrl+F5)', category: 'browser' },
  { id: 'address_bar', label: 'Adres Çubuğu (Ctrl+L)', category: 'browser' },
  { id: 'incognito', label: 'Gizli Pencere', category: 'browser' },
  { id: 'bookmark', label: 'Yer İmlerine Ekle', category: 'browser' },
  { id: 'history', label: 'Tarayıcı Geçmişi', category: 'browser' },
  { id: 'downloads', label: 'Tarayıcı İndirilenler', category: 'browser' },
  { id: 'devtools', label: 'Geliştirici Araçları (F12)', category: 'browser' },
  { id: 'zoom_in', label: 'Yakınlaştır', category: 'browser' },
  { id: 'zoom_out', label: 'Uzaklaştır', category: 'browser' },
  { id: 'zoom_reset', label: 'Yakınlaştırmayı Sıfırla', category: 'browser' },
  { id: 'view_source', label: 'Sayfa Kaynağı', category: 'browser' },
  { id: 'tab_search', label: 'Sekmelerde Ara', category: 'browser' },

  { id: 'web_google', label: 'Google Aç', category: 'web' },
  { id: 'web_youtube', label: 'YouTube Aç', category: 'web' },
  { id: 'web_github', label: 'GitHub Aç', category: 'web' },
  { id: 'web_gmail', label: 'Gmail Aç', category: 'web' },
  { id: 'web_drive', label: 'Google Drive Aç', category: 'web' },
  { id: 'web_maps', label: 'Google Haritalar Aç', category: 'web' },
  { id: 'web_translate', label: 'Google Çeviri Aç', category: 'web' },
  { id: 'web_claude', label: 'Claude Aç', category: 'web' },
  { id: 'open_target', label: 'Özel URL / Dosya Aç', category: 'web', hasTarget: true },

  { id: 'app_spotify', label: 'Spotify', category: 'apps' },
  { id: 'app_chrome', label: 'Google Chrome', category: 'apps' },
  { id: 'app_code', label: 'VS Code', category: 'apps' },
  { id: 'app_discord', label: 'Discord', category: 'apps' },
  { id: 'app_edge', label: 'Microsoft Edge', category: 'apps' },
  { id: 'app_firefox', label: 'Mozilla Firefox', category: 'apps' },
  { id: 'app_explorer', label: 'Dosya Gezgini', category: 'apps' },
  { id: 'app_notepad', label: 'Not Defteri', category: 'apps' },
  { id: 'tool_calc', label: 'Hesap Makinesi', category: 'apps' },
  { id: 'app_paint', label: 'Paint', category: 'apps' },
  { id: 'app_cmd', label: 'Komut İstemi (CMD)', category: 'apps' },
  { id: 'app_powershell', label: 'PowerShell', category: 'apps' },
  { id: 'app_terminal', label: 'Windows Terminal', category: 'apps' },
  { id: 'app_taskmgr', label: 'Görev Yöneticisi', category: 'apps' },
  { id: 'app_word', label: 'Microsoft Word', category: 'apps' },
  { id: 'app_excel', label: 'Microsoft Excel', category: 'apps' },
  { id: 'app_ppt', label: 'Microsoft PowerPoint', category: 'apps' },
  { id: 'app_outlook', label: 'Outlook', category: 'apps' },
  { id: 'app_teams', label: 'Microsoft Teams', category: 'apps' },
  { id: 'app_whatsapp', label: 'WhatsApp', category: 'apps' },
  { id: 'app_telegram', label: 'Telegram', category: 'apps' },
  { id: 'app_steam', label: 'Steam', category: 'apps' },
  { id: 'app_store', label: 'Microsoft Mağaza', category: 'apps' },
  { id: 'app_camera', label: 'Kamera', category: 'apps' },
  { id: 'app_photos', label: 'Fotoğraflar', category: 'apps' },
  { id: 'app_clock', label: 'Saat', category: 'apps' },
  { id: 'app_calendar', label: 'Takvim', category: 'apps' },
  { id: 'launch_vettakip', label: 'VetTakip', category: 'apps' },
  { id: 'launch_unity', label: 'Unity Hub', category: 'apps' },

  { id: 'tool_shot', label: 'Ekran Alıntısı (Win+Shift+S)', category: 'tools' },
  { id: 'shot_full', label: 'Tam Ekran Görüntüsü (PrtSc)', category: 'tools' },
  { id: 'shot_window', label: 'Aktif Pencere Görüntüsü (Alt+PrtSc)', category: 'tools' },
  { id: 'shot_save', label: 'Ekran Görüntüsü Kaydet (Win+PrtSc)', category: 'tools' },
  { id: 'app_snip', label: 'Ekran Alıntısı Aracı', category: 'tools' },
  { id: 'screen_record', label: 'Ekran Kaydı (Win+Alt+R)', category: 'tools' },
  { id: 'osk', label: 'Ekran Klavyesi', category: 'tools' },
  { id: 'narrator', label: 'Ekran Okuyucusu', category: 'tools' },

  { id: 'folder_downloads', label: 'İndirilenler Klasörü', category: 'folders' },
  { id: 'folder_documents', label: 'Belgeler Klasörü', category: 'folders' },
  { id: 'folder_desktop', label: 'Masaüstü Klasörü', category: 'folders' },
  { id: 'folder_pictures', label: 'Resimler Klasörü', category: 'folders' },
  { id: 'folder_music', label: 'Müzik Klasörü', category: 'folders' },
  { id: 'folder_videos', label: 'Videolar Klasörü', category: 'folders' },
  { id: 'folder_screenshots', label: 'Ekran Görüntüleri Klasörü', category: 'folders' },
  { id: 'folder_recent', label: 'Son Kullanılanlar', category: 'folders' },
  { id: 'folder_startup', label: 'Başlangıç Klasörü', category: 'folders' },
  { id: 'folder_temp', label: 'Temp Klasörü', category: 'folders' },
  { id: 'folder_thispc', label: 'Bu Bilgisayar', category: 'folders' },
  { id: 'folder_recycle', label: 'Geri Dönüşüm Kutusu', category: 'folders' },
  { id: 'empty_recycle', label: 'Geri Dönüşüm Kutusunu Boşalt', category: 'folders' },

  { id: 'set_display', label: 'Ekran Ayarları', category: 'settings' },
  { id: 'set_sound', label: 'Ses Ayarları', category: 'settings' },
  { id: 'set_bluetooth', label: 'Bluetooth Ayarları', category: 'settings' },
  { id: 'set_wifi', label: 'Wi-Fi Ayarları', category: 'settings' },
  { id: 'set_network', label: 'Ağ Ayarları', category: 'settings' },
  { id: 'set_airplane', label: 'Uçak Modu Ayarları', category: 'settings' },
  { id: 'set_vpn', label: 'VPN Ayarları', category: 'settings' },
  { id: 'set_battery', label: 'Pil Ayarları', category: 'settings' },
  { id: 'set_power', label: 'Güç ve Uyku Ayarları', category: 'settings' },
  { id: 'set_apps', label: 'Uygulamalar ve Özellikler', category: 'settings' },
  { id: 'set_startup', label: 'Başlangıç Uygulamaları', category: 'settings' },
  { id: 'set_update', label: 'Windows Update', category: 'settings' },
  { id: 'set_personal', label: 'Kişiselleştirme', category: 'settings' },
  { id: 'set_nightlight', label: 'Gece Işığı', category: 'settings' },
  { id: 'set_storage', label: 'Depolama Ayarları', category: 'settings' },
  { id: 'set_notif', label: 'Bildirim Ayarları', category: 'settings' },
  { id: 'set_defaults', label: 'Varsayılan Uygulamalar', category: 'settings' },
  { id: 'set_mouse', label: 'Fare Ayarları', category: 'settings' },
  { id: 'set_datetime', label: 'Tarih ve Saat Ayarları', category: 'settings' },
  { id: 'set_language', label: 'Dil ve Bölge Ayarları', category: 'settings' },
  { id: 'set_privacy', label: 'Gizlilik Ayarları', category: 'settings' },
  { id: 'set_about', label: 'Sistem Hakkında', category: 'settings' },

  { id: 'ctl_devmgr', label: 'Aygıt Yöneticisi', category: 'admin' },
  { id: 'ctl_disk', label: 'Disk Yönetimi', category: 'admin' },
  { id: 'ctl_services', label: 'Hizmetler', category: 'admin' },
  { id: 'ctl_events', label: 'Olay Görüntüleyicisi', category: 'admin' },
  { id: 'ctl_msconfig', label: 'Sistem Yapılandırması (msconfig)', category: 'admin' },
  { id: 'ctl_sysinfo', label: 'Sistem Bilgisi (msinfo32)', category: 'admin' },
  { id: 'ctl_netconn', label: 'Ağ Bağlantıları', category: 'admin' },
  { id: 'ctl_programs', label: 'Programlar ve Özellikler', category: 'admin' },
  { id: 'ctl_sound', label: 'Ses Denetim Masası', category: 'admin' },
  { id: 'ctl_firewall', label: 'Güvenlik Duvarı', category: 'admin' },
  { id: 'ctl_resmon', label: 'Kaynak İzleyici', category: 'admin' },
  { id: 'ctl_dxdiag', label: 'DirectX Tanı Aracı (dxdiag)', category: 'admin' },
  { id: 'ctl_tasksched', label: 'Görev Zamanlayıcı', category: 'admin' },
  { id: 'ctl_cleanmgr', label: 'Disk Temizleme', category: 'admin' },
  { id: 'ctl_comp', label: 'Bilgisayar Yönetimi', category: 'admin' },
  { id: 'ctl_rdp', label: 'Uzak Masaüstü Bağlantısı', category: 'admin' },
  { id: 'ctl_control', label: 'Denetim Masası', category: 'admin' },
  { id: 'ctl_charmap', label: 'Karakter Eşlem', category: 'admin' },
  { id: 'ctl_sysprops', label: 'Sistem Özellikleri', category: 'admin' },
  { id: 'ctl_regedit', label: 'Kayıt Defteri Düzenleyicisi', category: 'admin' },

  { id: 'info_ip_local', label: 'Yerel IP Sorgula', category: 'info' },
  { id: 'info_ip_public', label: 'Genel IP Sorgula', category: 'info' },
  { id: 'copy_ip', label: 'Yerel IP Panoya Kopyala', category: 'info' },
  { id: 'info_wifi', label: 'Wi-Fi Bilgisi', category: 'info' },
  { id: 'info_ping', label: 'Ping Testi (8.8.8.8)', category: 'info' },
  { id: 'net_flushdns', label: 'DNS Önbelleğini Temizle', category: 'info' },
  { id: 'info_battery', label: 'Pil Durumu', category: 'info' },
  { id: 'info_ram', label: 'RAM Kullanımı', category: 'info' },
  { id: 'info_cpu', label: 'İşlemci Kullanımı', category: 'info' },
  { id: 'info_disk', label: 'Disk Kullanımı', category: 'info' },
  { id: 'info_uptime', label: 'Açık Kalma Süresi', category: 'info' },
  { id: 'info_hostname', label: 'Bilgisayar Adı', category: 'info' },
  { id: 'info_date', label: 'Bugünün Tarihi', category: 'info' },

  { id: 'type_date', label: 'Tarih Yazdır (GG.AA.YYYY)', category: 'quick_type' },
  { id: 'type_time', label: 'Saat Yazdır (SS:DD)', category: 'quick_type' },
  { id: 'type_datetime', label: 'Tarih ve Saat Yazdır', category: 'quick_type' },
  { id: 'type_iso', label: 'ISO Tarih Yazdır (YYYY-AA-GG)', category: 'quick_type' },
  { id: 'type_timestamp', label: 'Unix Zaman Damgası Yazdır', category: 'quick_type' },
  { id: 'type_uuid', label: 'UUID Yazdır', category: 'quick_type' },

  { id: 'ppt_start', label: 'Sunumu Baştan Başlat (F5)', category: 'ppt' },
  { id: 'ppt_start_cur', label: 'Geçerli Slayttan Başlat', category: 'ppt' },
  { id: 'ppt_prev', label: 'Önceki Slayt', category: 'ppt' },
  { id: 'ppt_next', label: 'Sonraki Slayt', category: 'ppt' },
  { id: 'ppt_first', label: 'İlk Slayt', category: 'ppt' },
  { id: 'ppt_last', label: 'Son Slayt', category: 'ppt' },
  { id: 'ppt_black', label: 'Siyah Ekran', category: 'ppt' },
  { id: 'ppt_white', label: 'Beyaz Ekran', category: 'ppt' },
  { id: 'ppt_end', label: 'Sunumu Bitir', category: 'ppt' },

  { id: 'mouse_up', label: 'Fare Yukarı', category: 'mouse' },
  { id: 'mouse_down', label: 'Fare Aşağı', category: 'mouse' },
  { id: 'mouse_left', label: 'Fare Sola', category: 'mouse' },
  { id: 'mouse_right', label: 'Fare Sağa', category: 'mouse' },
  { id: 'click_left', label: 'Sol Tık', category: 'mouse' },
  { id: 'click_right', label: 'Sağ Tık', category: 'mouse' },
  { id: 'click_double', label: 'Çift Tık', category: 'mouse' },
  { id: 'click_middle', label: 'Orta Tık', category: 'mouse' },
  { id: 'scroll_up', label: 'Yukarı Kaydır', category: 'mouse' },
  { id: 'scroll_down', label: 'Aşağı Kaydır', category: 'mouse' },

  { id: 'code_palette', label: 'VS Code Komut Paleti', category: 'vscode' },
  { id: 'code_quickopen', label: 'VS Code Hızlı Dosya Aç', category: 'vscode' },
  { id: 'code_panel', label: 'VS Code Alt Panel / Terminal', category: 'vscode' },
  { id: 'code_sidebar', label: 'VS Code Kenar Çubuğu', category: 'vscode' },
  { id: 'code_find_all', label: 'VS Code Dosyalarda Ara', category: 'vscode' },
  { id: 'code_format', label: 'VS Code Kodu Biçimlendir', category: 'vscode' },
  { id: 'code_comment', label: 'VS Code Yorum Satırı Yap', category: 'vscode' },
  { id: 'code_uncomment', label: 'VS Code Yorumu Kaldır', category: 'vscode' },
  { id: 'code_goto_line', label: 'VS Code Satıra Git', category: 'vscode' },
  { id: 'code_rename', label: 'VS Code Yeniden Adlandır', category: 'vscode' },
  { id: 'code_definition', label: 'VS Code Tanıma Git', category: 'vscode' },
  { id: 'code_run', label: 'VS Code Çalıştır / Hata Ayıkla', category: 'vscode' },
  { id: 'code_stop', label: 'VS Code Durdur', category: 'vscode' },
  { id: 'code_save_all', label: 'VS Code Tümünü Kaydet', category: 'vscode' },
  { id: 'code_line_up', label: 'VS Code Satırı Yukarı Taşı', category: 'vscode' },
  { id: 'code_line_down', label: 'VS Code Satırı Aşağı Taşı', category: 'vscode' },
  { id: 'code_dup_down', label: 'VS Code Satırı Çoğalt', category: 'vscode' },
  { id: 'code_del_line', label: 'VS Code Satırı Sil', category: 'vscode' },
  { id: 'code_extensions', label: 'VS Code Eklentiler', category: 'vscode' },
  { id: 'code_problems', label: 'VS Code Sorunlar Paneli', category: 'vscode' },
  { id: 'code_zen', label: 'VS Code Zen Modu', category: 'vscode' },
];

const NODE_CATALOG = [
  { type: 'start', label: 'Başlat', category: 'flow', inputs: [], outputs: ['out'] },
  { type: 'delay', label: 'Bekle (Gecikme)', category: 'flow', inputs: ['in'], outputs: ['out'] },
  { type: 'loop', label: 'Döngü', category: 'flow', inputs: ['in'], outputs: ['body', 'done'] },
  { type: 'sequence', label: 'Sıralı Akış', category: 'flow', inputs: ['in'], outputs: ['then0', 'then1', 'then2'] },
  { type: 'branch', label: 'Eğer / If–Else', category: 'flow', inputs: ['in'], outputs: ['true', 'false'] },
  { type: 'set_var', label: 'Değişken Ayarla', category: 'flow', inputs: ['in'], outputs: ['out'] },
  { type: 'wait_until', label: 'Koşula Kadar Bekle', category: 'flow', inputs: ['in'], outputs: ['matched', 'timeout'] },
  { type: 'random_branch', label: 'Rastgele Dal', category: 'flow', inputs: ['in'], outputs: ['out0', 'out1', 'out2'] },
  { type: 'run_submacro', label: 'Başka Makro Çalıştır', category: 'flow', inputs: ['in'], outputs: ['out'] },
  { type: 'stop', label: 'Makroyu Durdur', category: 'flow', inputs: ['in'], outputs: [] },

  { type: 'mouse_move', label: 'Fare Taşı', category: 'mouse', inputs: ['in'], outputs: ['out'] },
  { type: 'mouse_click', label: 'Fare Tıkla', category: 'mouse', inputs: ['in'], outputs: ['out'] },
  { type: 'mouse_hold', label: 'Fare Basılı Tut', category: 'mouse', inputs: ['in'], outputs: ['out'] },
  { type: 'mouse_release', label: 'Fare Tuşu Bırak', category: 'mouse', inputs: ['in'], outputs: ['out'] },
  { type: 'mouse_drag', label: 'Fare Sürükle', category: 'mouse', inputs: ['in'], outputs: ['out'] },
  { type: 'mouse_scroll', label: 'Fare Kaydır', category: 'mouse', inputs: ['in'], outputs: ['out'] },

  { type: 'key_press', label: 'Tuş / Kısayol Bas', category: 'keyboard', inputs: ['in'], outputs: ['out'] },
  { type: 'key_hold', label: 'Tuş Basılı Tut', category: 'keyboard', inputs: ['in'], outputs: ['out'] },
  { type: 'key_release', label: 'Tuş Bırak', category: 'keyboard', inputs: ['in'], outputs: ['out'] },
  { type: 'type_text', label: 'Metin Yazdır', category: 'keyboard', inputs: ['in'], outputs: ['out'] },
  { type: 'paste_text', label: 'Hızlı Yapıştır', category: 'keyboard', inputs: ['in'], outputs: ['out'] },

  { type: 'control_action', label: 'Kontrol Komutu', category: 'control', inputs: ['in'], outputs: ['out'] },
  { type: 'open_target', label: 'Uygulama / URL Aç', category: 'system', inputs: ['in'], outputs: ['out'] },
  { type: 'focus_window', label: 'Pencereyi Öne Getir', category: 'window', inputs: ['in'], outputs: ['out'] },
  { type: 'window_control', label: 'Pencere Kontrolü', category: 'window', inputs: ['in'], outputs: ['out'] },
  { type: 'close_process', label: 'Uygulamayı Kapat', category: 'window', inputs: ['in'], outputs: ['out'] },
  { type: 'clipboard_set', label: 'Panoya Metin Kopyala', category: 'system', inputs: ['in'], outputs: ['out'] },
  { type: 'clear_clipboard', label: 'Panoyu Temizle', category: 'system', inputs: ['in'], outputs: ['out'] },
  { type: 'volume_set', label: 'Ses Seviyesi', category: 'system', inputs: ['in'], outputs: ['out'] },
  { type: 'audio_action', label: 'Ses & Mikrofon', category: 'system', inputs: ['in'], outputs: ['out'] },
  { type: 'brightness_set', label: 'Ekran Parlaklığı', category: 'system', inputs: ['in'], outputs: ['out'] },
  { type: 'media_action', label: 'Medya Kontrolü', category: 'system', inputs: ['in'], outputs: ['out'] },
  { type: 'power_action', label: 'Güç Yönetimi', category: 'system', inputs: ['in'], outputs: ['out'] },
  { type: 'system_action', label: 'Sistem Komutu', category: 'system', inputs: ['in'], outputs: ['out'] },
  { type: 'play_beep', label: 'Bildirim Sesi', category: 'automation', inputs: ['in'], outputs: ['out'] },
  { type: 'pc_notification', label: 'PC Bildirimi', category: 'automation', inputs: ['in'], outputs: ['out'] },
  { type: 'screenshot_save', label: 'Ekran Görüntüsü Kaydet', category: 'automation', inputs: ['in'], outputs: ['out'] },
  { type: 'http_request', label: 'Webhook / HTTP İsteği', category: 'automation', inputs: ['in'], outputs: ['out'] },
  { type: 'run_cmd', label: 'Özel Komut / PowerShell', category: 'automation', inputs: ['in'], outputs: ['out'] },
];

function createMacroEngine(ctx = {}) {
  const actionsMap = ctx.actionsMap || {};
  const openTargetFn = ctx.openTarget || actionsMap.open_target;
  const getClipboardFn = ctx.getClipboard;
  const setClipboardFn = ctx.setClipboard;
  const setBrightnessFn = ctx.setBrightness;
  const changeBrightnessFn = ctx.changeBrightness;
  const getMacrosFn = ctx.getMacros;

  let workerPs = null;
  let workerReadyPromise = null;
  let workerStdoutBuf = '';
  let idleTimer = null;
  let nextReqId = 1;
  const pendingReqs = new Map();
  let cleaningUp = false;

  let activeRun = null;
  let lastStatus = {
    running: false,
    runId: null,
    activeMacroId: null,
    currentNodeId: null,
    stepsExecuted: 0,
    lastError: null,
  };

  function resetIdleTimer() {
    if (idleTimer) clearTimeout(idleTimer);
    if (!workerPs || cleaningUp) return;
    idleTimer = setTimeout(() => {
      if (activeRun) {
        resetIdleTimer();
        return;
      }
      shutdownWorker();
    }, WORKER_IDLE_MS);
  }

  function rejectAllPending(reason) {
    pendingReqs.forEach((entry) => {
      clearTimeout(entry.timer);
      entry.reject(new Error(reason || 'Win32 işçi süreci kapandı'));
    });
    pendingReqs.clear();
  }

  function shutdownWorker() {
    if (idleTimer) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }
    const ps = workerPs;
    workerPs = null;
    workerReadyPromise = null;
    workerStdoutBuf = '';
    if (!ps) return;
    try {
      if (ps.stdin && !ps.stdin.destroyed) {
        ps.stdin.write(JSON.stringify({ id: 0, op: 'shutdown' }) + '\n');
      }
    } catch (e) {}
    setTimeout(() => {
      try {
        ps.kill();
      } catch (e) {}
    }, 250);
    rejectAllPending('Win32 işçi süreci durduruldu');
  }

  function ensureWorker() {
    if (cleaningUp) return Promise.reject(new Error('Sunucu kapanıyor'));
    if (workerPs && workerReadyPromise) {
      resetIdleTimer();
      return workerReadyPromise;
    }

    const scriptFile = path.join(os.tmpdir(), 'sirinduzdeck-macro-win32.ps1');
    fs.writeFileSync(scriptFile, WIN32_WORKER_PS, 'utf8');

    const psExe = resolvePsExe();

    workerStdoutBuf = '';
    const ps = spawn(psExe, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptFile], {
      windowsHide: true,
    });
    workerPs = ps;

    workerReadyPromise = new Promise((resolve, reject) => {
      let readyDone = false;
      const bootTimer = setTimeout(() => {
        if (!readyDone) {
          readyDone = true;
          shutdownWorker();
          reject(new Error('Win32 makro işçisi başlatılamadı (zaman aşımı)'));
        }
      }, 12000);

      ps.stdout.setEncoding('utf8');
      ps.stdout.on('data', (chunk) => {
        workerStdoutBuf += chunk;
        let idx;
        while ((idx = workerStdoutBuf.indexOf('\n')) >= 0) {
          const line = workerStdoutBuf.slice(0, idx).replace(/^\uFEFF/, '').trim();
          workerStdoutBuf = workerStdoutBuf.slice(idx + 1);
          if (!line) continue;
          let msg = null;
          try {
            msg = JSON.parse(line);
          } catch (e) {
            continue;
          }
          if (msg && msg.ready && !readyDone) {
            readyDone = true;
            clearTimeout(bootTimer);
            resetIdleTimer();
            resolve();
            continue;
          }
          if (msg && typeof msg.id === 'number' && pendingReqs.has(msg.id)) {
            const req = pendingReqs.get(msg.id);
            pendingReqs.delete(msg.id);
            clearTimeout(req.timer);
            if (msg.ok === false) {
              req.reject(new Error(msg.error || 'Win32 işlem hatası'));
            } else {
              req.resolve(msg);
            }
          }
        }
      });

      ps.stderr.setEncoding('utf8');
      ps.stderr.on('data', () => {});

      ps.stdin.on('error', () => {});

      ps.on('error', (err) => {
        if (!readyDone) {
          readyDone = true;
          clearTimeout(bootTimer);
          reject(err);
        }
        if (workerPs === ps) {
          workerPs = null;
          workerReadyPromise = null;
        }
        rejectAllPending(err && err.message);
      });

      ps.on('exit', () => {
        if (!readyDone) {
          readyDone = true;
          clearTimeout(bootTimer);
          reject(new Error('Win32 makro işçisi beklenmedik şekilde kapandı'));
        }
        if (workerPs === ps) {
          workerPs = null;
          workerReadyPromise = null;
        }
        rejectAllPending('Win32 makro işçisi kapandı');
      });
    });

    return workerReadyPromise;
  }

  async function sendWorkerCmd(payload, timeoutMs = 4000) {
    await ensureWorker();
    resetIdleTimer();
    return new Promise((resolve, reject) => {
      if (!workerPs || !workerPs.stdin || workerPs.stdin.destroyed) {
        return reject(new Error('Win32 işçisi hazır değil'));
      }
      const id = nextReqId++;
      const timer = setTimeout(() => {
        pendingReqs.delete(id);
        reject(new Error('Win32 komutu zaman aşımına uğradı'));
      }, timeoutMs);
      pendingReqs.set(id, { resolve, reject, timer });
      try {
        workerPs.stdin.write(JSON.stringify({ ...payload, id }) + '\n');
      } catch (e) {
        clearTimeout(timer);
        pendingReqs.delete(id);
        reject(e);
      }
    });
  }

  async function releaseAllInputs() {
    if (!workerPs) return;
    try {
      await sendWorkerCmd({ op: 'release_all' }, 1500);
    } catch (e) {}
  }

  async function getCursorPosition() {
    const res = await sendWorkerCmd({ op: 'cursor' }, 4000);
    return {
      ok: true,
      x: Number(res.x) || 0,
      y: Number(res.y) || 0,
      colorHex: typeof res.colorHex === 'string' && res.colorHex ? res.colorHex : '#000000',
      screenWidth: Number(res.screenWidth) || 1920,
      screenHeight: Number(res.screenHeight) || 1080,
    };
  }

  async function getPixelColor(x, y) {
    const px = Math.round(clampNum(x, -20000, 20000, 0));
    const py = Math.round(clampNum(y, -20000, 20000, 0));
    const res = await sendWorkerCmd({ op: 'get_pixel', x: px, y: py }, 4000);
    return {
      ok: true,
      x: px,
      y: py,
      colorHex: typeof res.colorHex === 'string' && res.colorHex ? res.colorHex : '#000000',
    };
  }

  async function getActiveWindow() {
    const res = await sendWorkerCmd({ op: 'get_active_window' }, 4000);
    return {
      ok: true,
      processName: String(res.processName || ''),
      title: String(res.title || ''),
    };
  }

  async function readClipboardTextFast() {
    try {
      const res = await sendWorkerCmd({ op: 'get_clipboard_text' }, 3000);
      return typeof res.text === 'string' ? res.text : '';
    } catch (e) {
      if (typeof getClipboardFn === 'function') {
        const data = await getClipboardFn();
        return data && typeof data.text === 'string' ? data.text : '';
      }
      return '';
    }
  }

  function spawnNotification(rawTitle, rawMessage) {
    const title = String(rawTitle || 'Sirinduz Deck').trim().slice(0, 120) || 'Sirinduz Deck';
    const message = String(rawMessage || 'Makro bildirimi').trim().slice(0, 500) || 'Makro bildirimi';
    const titleB64 = Buffer.from(title, 'utf8').toString('base64');
    const msgB64 = Buffer.from(message, 'utf8').toString('base64');
    const script = [
      "$ErrorActionPreference='SilentlyContinue'",
      'Add-Type -AssemblyName System.Windows.Forms',
      'Add-Type -AssemblyName System.Drawing',
      `$t = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${titleB64}'))`,
      `$m = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${msgB64}'))`,
      '$ni = New-Object System.Windows.Forms.NotifyIcon',
      '$ni.Icon = [System.Drawing.SystemIcons]::Information',
      '$ni.BalloonTipIcon = [System.Windows.Forms.ToolTipIcon]::Info',
      '$ni.BalloonTipTitle = $t',
      '$ni.BalloonTipText = $m',
      '$ni.Visible = $true',
      '$ni.ShowBalloonTip(4000)',
      'Start-Sleep -Milliseconds 4500',
      '$ni.Visible = $false',
      '$ni.Dispose()',
    ].join(';');
    const encoded = Buffer.from(script, 'utf16le').toString('base64');
    const child = spawn(
      resolvePsExe(),
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-EncodedCommand', encoded],
      { windowsHide: true, stdio: 'ignore' }
    );
    child.on('error', () => {});
    child.unref();
  }

  function execPowerShellEncoded(command, timeoutMs, signal) {
    return new Promise((resolve, reject) => {
      if (signal && signal.aborted) {
        const err = new Error('Makro durduruldu');
        err.code = 'ABORTED';
        return reject(err);
      }
      const head =
        "$ProgressPreference='SilentlyContinue';try{[Console]::OutputEncoding=[System.Text.Encoding]::UTF8}catch{};";
      const encoded = Buffer.from(head + command, 'utf16le').toString('base64');
      const child = spawn(
        resolvePsExe(),
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-EncodedCommand', encoded],
        { windowsHide: true }
      );
      let stdout = '';
      let stderr = '';
      let settled = false;

      const finish = (err, out) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (signal) signal.removeEventListener('abort', onAbort);
        if (err) reject(err);
        else resolve(out);
      };

      const onAbort = () => {
        try {
          child.kill();
        } catch (e) {}
        const err = new Error('Makro durduruldu');
        err.code = 'ABORTED';
        finish(err);
      };

      if (signal) signal.addEventListener('abort', onAbort, { once: true });

      const timer = setTimeout(() => {
        try {
          child.kill();
        } catch (e) {}
        finish(new Error('PowerShell komutu zaman aşımına uğradı'));
      }, timeoutMs);

      if (child.stdin) child.stdin.end();
      if (child.stdout) {
        child.stdout.setEncoding('utf8');
        child.stdout.on('data', (chunk) => {
          if (stdout.length < 65536) stdout += chunk;
        });
      }
      if (child.stderr) {
        child.stderr.setEncoding('utf8');
        child.stderr.on('data', (chunk) => {
          if (stderr.length < 16384) stderr += chunk;
        });
      }
      child.on('error', (err) => {
        finish(new Error((err && err.message) || 'PowerShell çalıştırılamadı'));
      });
      child.on('close', (code) => {
        if (code !== 0 && stderr.trim()) {
          finish(new Error(stderr.trim().slice(0, 300)));
          return;
        }
        finish(null, stdout.trim());
      });
    });
  }

  async function invokeControlAction(rawAction, params = {}) {
    const act = String(rawAction || '').trim();
    if (!act) return;

    if (act === 'vol_set') {
      const v = Math.round(clampNum(params.value ?? params.val, 0, 100, 50));
      await sendWorkerCmd({ op: 'audio_volume_set', value: v }).catch(() => {});
      if (typeof actionsMap.vol_set === 'function') {
        await actionsMap.vol_set(v);
      }
      return;
    }

    if (act === 'open_target') {
      const target = String(params.target || params.value || '').trim();
      if (target && typeof openTargetFn === 'function') {
        await openTargetFn(target);
      }
      return;
    }

    if (act === 'bright_up') {
      const step = Math.round(clampNum(params.value ?? params.step, 1, 100, 5));
      if (typeof changeBrightnessFn === 'function') changeBrightnessFn(step);
      return;
    }

    if (act === 'bright_down') {
      const step = Math.round(clampNum(params.value ?? params.step, 1, 100, 5));
      if (typeof changeBrightnessFn === 'function') changeBrightnessFn(-step);
      return;
    }

    if (act === 'bright_min') {
      if (typeof setBrightnessFn === 'function') setBrightnessFn(0);
      return;
    }

    if (act === 'bright_mid') {
      if (typeof setBrightnessFn === 'function') setBrightnessFn(50);
      return;
    }

    if (act === 'bright_max') {
      if (typeof setBrightnessFn === 'function') setBrightnessFn(100);
      return;
    }

    if (act === 'bright_set') {
      const v = Math.round(clampNum(params.value ?? params.val, 0, 100, 70));
      if (typeof setBrightnessFn === 'function') setBrightnessFn(v);
      return;
    }

    if (act === 'mic_mute' || act === 'mic_mute_toggle') {
      await sendWorkerCmd({ op: 'mic_mute_toggle' });
      return;
    }

    if (Object.prototype.hasOwnProperty.call(actionsMap, act) && typeof actionsMap[act] === 'function') {
      await actionsMap[act](params.value ?? params.target);
    }
  }

  async function evaluateCondition(p, runCtx, nodeId) {
    const legacyModeCond = p.mode && p.mode !== 'hold' && p.mode !== 'toggle' ? p.mode : '';
    const cond = String(p.condition || p.conditionType || legacyModeCond || 'active_window').trim();

    if (cond === 'keyPressed' || cond === 'key_pressed') {
      const pressMode = String(p.mode || p.pressMode || p.keyMode || 'hold').trim().toLowerCase() === 'toggle' ? 'toggle' : 'hold';
      const spec = resolveKeyStateSpec(p);
      if (!spec.groups && !spec.ch) return false;
      const macroScope = (runCtx && runCtx.macroId) ? String(runCtx.macroId) : 'default';
      const cleanNodeId = nodeId ? String(nodeId).trim() : '';
      const scope = cleanNodeId ? `${macroScope}::${cleanNodeId}` : macroScope;
      const res = await sendWorkerCmd({
        op: 'check_key_state',
        groups: spec.groups,
        ch: spec.ch,
        mode: pressMode,
        scope,
      }, 3000);
      return Boolean(res && res.pressed);
    }

    if (cond === 'active_window') {
      const target = String(p.value ?? p.query ?? '').trim().toLowerCase();
      if (!target) return false;
      const targetNoExe = target.endsWith('.exe') ? target.slice(0, -4) : target;
      const aw = await sendWorkerCmd({ op: 'get_active_window' }, 3000);
      const proc = String(aw.processName || '').trim().toLowerCase();
      const title = String(aw.title || '').trim().toLowerCase();
      const matchMode = String(p.matchMode || p.operator || 'contains').trim().toLowerCase();
      if (matchMode === 'equals' || matchMode === '==') {
        return proc === target || proc === targetNoExe || title === target;
      }
      if (matchMode === '!=' || matchMode === 'not_contains') {
        return !(proc.includes(targetNoExe) || title.includes(target));
      }
      return proc.includes(targetNoExe) || title.includes(target);
    }

    if (cond === 'process_running') {
      const procName = String(p.value ?? p.processName ?? '').trim();
      if (!procName) return false;
      const res = await sendWorkerCmd({ op: 'is_process_running', name: procName }, 3000);
      return Boolean(res.running);
    }

    if (cond === 'pixel_color') {
      const x = Math.round(clampNum(p.x, -20000, 20000, 0));
      const y = Math.round(clampNum(p.y, -20000, 20000, 0));
      const tolerance = clampNum(p.tolerance, 0, 255, 15);
      const expected = parseHexColor(p.colorHex || p.color || '#FFFFFF');
      const res = await sendWorkerCmd({ op: 'get_pixel', x, y }, 3000);
      const actual = parseHexColor(res.colorHex);
      return (
        Math.abs(actual.r - expected.r) <= tolerance &&
        Math.abs(actual.g - expected.g) <= tolerance &&
        Math.abs(actual.b - expected.b) <= tolerance
      );
    }

    if (cond === 'clipboard_contains') {
      const needle = String(p.value ?? '');
      if (!needle) return false;
      const clipText = await readClipboardTextFast();
      if (p.caseSensitive === true) {
        return clipText.includes(needle);
      }
      return clipText.toLowerCase().includes(needle.toLowerCase());
    }

    if (cond === 'var_compare') {
      const key = String(p.key || p.varName || '').trim();
      if (!key) return false;
      const op = String(p.operator || p.op || '==').trim();
      const hasVar = runCtx.vars.has(key);
      const rawLeft = hasVar ? runCtx.vars.get(key) : '';
      const rawRight = p.value ?? '';
      const strRight = String(rawRight).trim();
      const rightIsNum = strRight !== '' && Number.isFinite(Number(strRight));
      const strLeft = String(rawLeft).trim();
      const leftIsNum = hasVar ? (strLeft !== '' && Number.isFinite(Number(strLeft))) : rightIsNum;

      if (leftIsNum && rightIsNum) {
        const a = hasVar ? Number(strLeft) : 0;
        const b = Number(strRight);
        if (op === '==') return a === b;
        if (op === '!=') return a !== b;
        if (op === '>') return a > b;
        if (op === '<') return a < b;
        if (op === '>=') return a >= b;
        if (op === '<=') return a <= b;
        return a === b;
      }

      const sa = String(rawLeft);
      const sb = String(rawRight);
      if (op === '==') return sa === sb;
      if (op === '!=') return sa !== sb;
      if (op === '>') return sa > sb;
      if (op === '<') return sa < sb;
      if (op === '>=') return sa >= sb;
      if (op === '<=') return sa <= sb;
      return sa === sb;
    }

    if (cond === 'time_range') {
      const startMin = parseClockMinutes(p.startTime || '22:00');
      const endMin = parseClockMinutes(p.endTime || '07:00');
      if (startMin === null || endMin === null) return false;
      const now = new Date();
      const curMin = now.getHours() * 60 + now.getMinutes();
      if (startMin <= endMin) {
        return curMin >= startMin && curMin <= endMin;
      }
      return curMin >= startMin || curMin <= endMin;
    }

    return false;
  }

  async function smoothMoveTo(targetX, targetY, durationMs, signal) {
    const dur = clampNum(durationMs, 0, 30000, 0);
    if (dur <= 16) {
      await sendWorkerCmd({ op: 'mouse_move', x: Math.round(targetX), y: Math.round(targetY), relative: false });
      return;
    }
    const cur = await getCursorPosition();
    const startX = cur.x;
    const startY = cur.y;
    const stepMs = 14;
    const steps = Math.max(2, Math.min(400, Math.round(dur / stepMs)));
    const startedAt = Date.now();
    for (let i = 1; i <= steps; i++) {
      if (signal && signal.aborted) {
        const err = new Error('Makro durduruldu');
        err.code = 'ABORTED';
        throw err;
      }
      const t = i / steps;
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const nx = Math.round(startX + (targetX - startX) * ease);
      const ny = Math.round(startY + (targetY - startY) * ease);
      await sendWorkerCmd({ op: 'mouse_move', x: nx, y: ny, relative: false });
      const targetElapsed = Math.round((i * dur) / steps);
      const wait = targetElapsed - (Date.now() - startedAt);
      if (wait > 1) await abortableSleep(wait, signal);
    }
  }

  async function executeSingleNode(node, runCtx) {
    const p = (node && node.params && typeof node.params === 'object') ? node.params : {};
    const { signal } = runCtx;

    switch (node.type) {
      case 'start':
        return;

      case 'delay': {
        let waitMs = clampNum(p.ms, 0, 300000, 250);
        if (p.random) {
          const lo = clampNum(p.minMs, 0, 300000, 100);
          const hi = Math.max(lo, clampNum(p.maxMs, 0, 300000, 500));
          waitMs = Math.round(lo + Math.random() * (hi - lo));
        }
        await abortableSleep(waitMs, signal);
        return;
      }

      case 'stop': {
        const stopErr = new Error(STOP_SIGNAL);
        stopErr.code = STOP_SIGNAL;
        throw stopErr;
      }

      case 'set_var': {
        const key = String(p.key || p.name || '').trim();
        if (!key) return;
        const op = String(p.op || p.mode || 'set').trim();
        if (op === 'cursor') {
          const { x, y } = await getCursorPosition();
          runCtx.vars.set(key, p.format === 'x, y' ? `${x}, ${y}` : `${x},${y}`);
          runCtx.vars.set(`${key}_x`, x);
          runCtx.vars.set(`${key}_y`, y);
          return;
        }
        if (op === 'add' || op === 'sub') {
          const curNum = Number(runCtx.vars.get(key)) || 0;
          const rawDelta = Number(p.value);
          const delta = Number.isFinite(rawDelta) ? rawDelta : 1;
          runCtx.vars.set(key, op === 'sub' ? curNum - delta : curNum + delta);
          return;
        }
        if (op === 'toggle') {
          const curVal = runCtx.vars.get(key);
          const truthy =
            curVal === true ||
            curVal === 1 ||
            String(curVal).toLowerCase() === 'true' ||
            String(curVal) === '1';
          runCtx.vars.set(key, !truthy);
          return;
        }
        runCtx.vars.set(key, p.value ?? '');
        return;
      }

      case 'mouse_move': {
        const dur = clampNum(p.durationMs, 0, 30000, 0);
        const varName = String(p.varName || '').trim();
        const useVar = p.mode === 'var' || (!p.mode && Boolean(varName));
        if (useVar && varName) {
          let tx = null;
          let ty = null;
          const rawVx = runCtx.vars.get(`${varName}_x`);
          const rawVy = runCtx.vars.get(`${varName}_y`);
          if (rawVx !== undefined && rawVy !== undefined && rawVx !== '' && rawVy !== '') {
            const nx = Number(rawVx);
            const ny = Number(rawVy);
            if (Number.isFinite(nx) && Number.isFinite(ny)) {
              tx = nx;
              ty = ny;
            }
          }
          if (tx === null || ty === null) {
            const rawPair = runCtx.vars.get(varName);
            if (rawPair !== undefined && rawPair !== null) {
              const parts = String(rawPair).split(',');
              if (parts.length >= 2) {
                const nx = Number(parts[0].trim());
                const ny = Number(parts[1].trim());
                if (Number.isFinite(nx) && Number.isFinite(ny)) {
                  tx = nx;
                  ty = ny;
                }
              }
            }
          }
          if (tx !== null && ty !== null) {
            const ox = p.dx !== undefined && p.dx !== '' && p.dx !== null ? clampNum(p.dx, -10000, 10000, 0) : 0;
            const oy = p.dy !== undefined && p.dy !== '' && p.dy !== null ? clampNum(p.dy, -10000, 10000, 0) : 0;
            const x = Math.round(clampNum(tx + ox, -20000, 20000, 0));
            const y = Math.round(clampNum(ty + oy, -20000, 20000, 0));
            await smoothMoveTo(x, y, dur, signal);
            return;
          }
        }
        const isRel = p.mode === 'rel' || Boolean(p.relative);
        if (isRel) {
          const dx = Math.round(clampNum(p.dx, -10000, 10000, 0));
          const dy = Math.round(clampNum(p.dy, -10000, 10000, 0));
          if (dur > 16) {
            const cur = await getCursorPosition();
            await smoothMoveTo(cur.x + dx, cur.y + dy, dur, signal);
          } else {
            await sendWorkerCmd({ op: 'mouse_move', x: dx, y: dy, relative: true });
          }
        } else {
          const x = Math.round(clampNum(p.x, -20000, 20000, 0));
          const y = Math.round(clampNum(p.y, -20000, 20000, 0));
          await smoothMoveTo(x, y, dur, signal);
        }
        return;
      }

      case 'mouse_click': {
        const button = ['left', 'right', 'middle'].includes(p.button) ? p.button : 'left';
        const dbl = p.clickType === 'double' || Boolean(p.double);
        const hasCoords =
          p.useCoords === true ||
          (p.useCoords !== false && p.x !== undefined && p.x !== '' && p.x !== null && p.y !== undefined && p.y !== '' && p.y !== null);
        const x = hasCoords ? Math.round(clampNum(p.x, -20000, 20000, 0)) : 0;
        const y = hasCoords ? Math.round(clampNum(p.y, -20000, 20000, 0)) : 0;
        await sendWorkerCmd({ op: 'mouse_click', button, double: dbl, moveFirst: hasCoords, x, y });
        return;
      }

      case 'mouse_hold': {
        const button = ['left', 'right', 'middle'].includes(p.button) ? p.button : 'left';
        const dur = clampNum(p.durationMs, 0, 300000, 0);
        await sendWorkerCmd({ op: 'mouse_down', button });
        if (dur > 0) {
          await abortableSleep(dur, signal);
          await sendWorkerCmd({ op: 'mouse_up', button });
        }
        return;
      }

      case 'mouse_release': {
        const button = ['left', 'right', 'middle', 'all'].includes(p.button) ? p.button : 'all';
        await sendWorkerCmd({ op: 'mouse_up', button });
        return;
      }

      case 'mouse_drag': {
        const button = ['left', 'right', 'middle'].includes(p.button) ? p.button : 'left';
        const x1 = Math.round(clampNum(p.x1, -20000, 20000, 0));
        const y1 = Math.round(clampNum(p.y1, -20000, 20000, 0));
        const x2 = Math.round(clampNum(p.x2, -20000, 20000, 0));
        const y2 = Math.round(clampNum(p.y2, -20000, 20000, 0));
        const dur = clampNum(p.durationMs, 30, 30000, 300);
        await sendWorkerCmd({ op: 'mouse_move', x: x1, y: y1, relative: false });
        await abortableSleep(20, signal);
        await sendWorkerCmd({ op: 'mouse_down', button });
        await abortableSleep(20, signal);
        await smoothMoveTo(x2, y2, dur, signal);
        await abortableSleep(20, signal);
        await sendWorkerCmd({ op: 'mouse_up', button });
        return;
      }

      case 'mouse_scroll': {
        const dir = p.direction === 'down' ? -1 : 1;
        const steps = clampNum(p.amount, 1, 100, 3);
        await sendWorkerCmd({ op: 'mouse_scroll', delta: Math.round(dir * steps * 120) });
        return;
      }

      case 'key_press': {
        const spec = String(p.keys || p.key || 'Enter');
        const parsed = parseKeyCombo(spec);
        await sendWorkerCmd({ op: 'key_combo', mods: parsed.mods, vk: parsed.vk, ch: parsed.ch });
        return;
      }

      case 'key_hold': {
        const spec = String(p.key || p.keys || 'Shift');
        const dur = clampNum(p.durationMs, 0, 300000, 0);
        const parsed = parseKeyCombo(spec);
        await sendWorkerCmd({ op: 'key_down', vks: parsed.allVks, ch: parsed.ch });
        if (dur > 0) {
          await abortableSleep(dur, signal);
          await sendWorkerCmd({ op: 'key_up', vks: parsed.allVks, ch: parsed.ch, all: false });
        }
        return;
      }

      case 'key_release': {
        const spec = String(p.key || p.keys || '').trim();
        if (!spec || spec.toLowerCase() === 'all' || spec.toLowerCase() === 'tümü') {
          await sendWorkerCmd({ op: 'key_up', vks: [], ch: '', all: true });
        } else {
          const parsed = parseKeyCombo(spec);
          await sendWorkerCmd({ op: 'key_up', vks: parsed.allVks, ch: parsed.ch, all: false });
        }
        return;
      }

      case 'type_text': {
        const text = String(p.text ?? '');
        if (!text) return;
        const intervalMs = clampNum(p.intervalMs, 0, 5000, 0);
        if (intervalMs <= 0) {
          await sendWorkerCmd({ op: 'type_text', text }, Math.max(4000, text.length * 15));
        } else {
          const chars = Array.from(text);
          for (let i = 0; i < chars.length; i++) {
            if (signal && signal.aborted) {
              const err = new Error('Makro durduruldu');
              err.code = 'ABORTED';
              throw err;
            }
            await sendWorkerCmd({ op: 'type_text', text: chars[i] });
            if (i < chars.length - 1) {
              await abortableSleep(intervalMs, signal);
            }
          }
        }
        return;
      }

      case 'paste_text': {
        const text = String(p.text ?? '');
        if (!text) return;
        let copiedOk = false;
        try {
          const res = await sendWorkerCmd({ op: 'set_clipboard_text', text }, 4000);
          copiedOk = Boolean(res.copied);
        } catch (e) {}
        if (!copiedOk && typeof setClipboardFn === 'function') {
          await setClipboardFn({ text });
        }
        await abortableSleep(25, signal);
        await sendWorkerCmd({ op: 'key_combo', mods: [0xA2], vk: 0x56, ch: '' });
        await abortableSleep(20, signal);
        return;
      }

      case 'clear_clipboard': {
        await sendWorkerCmd({ op: 'clear_clipboard' }, 3000);
        return;
      }

      case 'open_target': {
        const target = String(p.target || '').trim();
        if (target && typeof openTargetFn === 'function') {
          await openTargetFn(target);
        }
        return;
      }

      case 'volume_set': {
        if (p.mode === 'mute' || p.mute === true) {
          await sendWorkerCmd({ op: 'key_combo', mods: [], vk: 0xAD, ch: '' });
        } else {
          const val = Math.round(clampNum(p.value, 0, 100, 50));
          await sendWorkerCmd({ op: 'audio_volume_set', value: val }).catch(() => {});
          if (typeof actionsMap.vol_set === 'function') {
            await actionsMap.vol_set(val);
          }
        }
        return;
      }

      case 'audio_action': {
        const mode = String(p.mode || p.action || 'set').trim();
        if (mode === 'set') {
          const val = Math.round(clampNum(p.value, 0, 100, 50));
          await sendWorkerCmd({ op: 'audio_volume_set', value: val }).catch(() => {});
          if (typeof actionsMap.vol_set === 'function') {
            await actionsMap.vol_set(val);
          }
          return;
        }
        if (mode === 'up') {
          const step = Math.round(clampNum(p.value, 1, 100, 5));
          await sendWorkerCmd({ op: 'audio_volume_step', delta: step });
          return;
        }
        if (mode === 'down') {
          const step = Math.round(clampNum(p.value, 1, 100, 5));
          await sendWorkerCmd({ op: 'audio_volume_step', delta: -step });
          return;
        }
        if (mode === 'mute_toggle') {
          await sendWorkerCmd({ op: 'key_combo', mods: [], vk: 0xAD, ch: '' });
          return;
        }
        if (mode === 'mic_mute_toggle') {
          await sendWorkerCmd({ op: 'mic_mute_toggle' });
          return;
        }
        return;
      }

      case 'brightness_set': {
        if (typeof setBrightnessFn === 'function') {
          setBrightnessFn(Math.round(clampNum(p.value, 0, 100, 70)));
        }
        return;
      }

      case 'media_action': {
        const act = ['play_pause', 'next', 'prev', 'media_stop'].includes(p.action) ? p.action : 'play_pause';
        if (typeof actionsMap[act] === 'function') {
          await actionsMap[act]();
        }
        return;
      }

      case 'clipboard_set': {
        const text = String(p.text ?? '');
        let copiedOk = false;
        try {
          const res = await sendWorkerCmd({ op: 'set_clipboard_text', text }, 4000);
          copiedOk = Boolean(res.copied);
        } catch (e) {}
        if (!copiedOk && typeof setClipboardFn === 'function') {
          await setClipboardFn({ text });
        }
        return;
      }

      case 'system_action': {
        const cmd = String(p.command || 'lock').trim();
        await invokeControlAction(cmd, p);
        return;
      }

      case 'control_action': {
        const act = String(p.action || p.command || '').trim();
        await invokeControlAction(act, p);
        return;
      }

      case 'focus_window': {
        const query = String(p.query ?? p.title ?? p.value ?? '').trim();
        if (!query) return;
        await sendWorkerCmd({ op: 'focus_window', query }, 4000);
        return;
      }

      case 'window_control': {
        const allowed = ['maximize', 'minimize', 'restore', 'close', 'minimize_all'];
        const rawMode = String(p.mode || p.action || '').trim();
        const mode = allowed.includes(rawMode) ? rawMode : 'maximize';
        await sendWorkerCmd({ op: 'window_control', mode }, 4000);
        return;
      }

      case 'close_process': {
        const rawProc = String(p.processName ?? p.value ?? '').trim();
        const clean = cleanProcessName(rawProc);
        if (!clean) return;
        if (CRITICAL_PROCESSES.has(clean)) {
          throw new Error(`Kritik sistem işlemi güvenlik nedeniyle kapatılamaz: ${clean}`);
        }
        await sendWorkerCmd({ op: 'close_process', processName: clean, serverPid: process.pid }, 6000);
        return;
      }

      case 'power_action': {
        const mode = String(p.mode || p.action || 'lock').trim();
        const map = {
          lock: 'lock',
          sleep: 'sleep',
          screen_off: 'monitor_off',
          monitor_off: 'monitor_off',
          restart: 'restart',
          shutdown: 'shutdown',
          signout: 'signout',
        };
        const targetAct = map[mode];
        if (targetAct) {
          await invokeControlAction(targetAct, p);
        }
        return;
      }

      case 'play_beep': {
        const frequency = Math.round(clampNum(p.frequency, 200, 2000, 800));
        const durationMs = Math.round(clampNum(p.durationMs, 50, 1500, 200));
        await sendWorkerCmd({ op: 'play_beep', frequency, durationMs }, durationMs + 3000);
        return;
      }

      case 'pc_notification': {
        spawnNotification(p.title, p.message);
        return;
      }

      case 'screenshot_save': {
        const res = await sendWorkerCmd({ op: 'screenshot_save' }, 10000);
        const varKey = String(p.saveToVar || '').trim();
        if (varKey && res && res.path) {
          runCtx.vars.set(varKey, String(res.path));
        }
        return;
      }

      case 'http_request': {
        const rawUrl = String(p.url || '').trim();
        if (!rawUrl) return;
        let parsedUrl;
        try {
          parsedUrl = new URL(rawUrl);
        } catch (e) {
          throw new Error('Geçersiz HTTP adresi');
        }
        if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
          throw new Error('Yalnızca http:// ve https:// istekleri desteklenir');
        }
        const rawMethod = String(p.method || 'GET').trim().toUpperCase();
        const method = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(rawMethod) ? rawMethod : 'GET';
        const timeoutMs = clampNum(p.timeoutMs, 500, 30000, 10000);

        const headers = { 'User-Agent': 'SirinduzDeckMacro/2.0' };
        if (p.headers && typeof p.headers === 'object' && !Array.isArray(p.headers)) {
          Object.entries(p.headers).forEach(([hk, hv]) => {
            if (hk && hv !== undefined && hv !== null) headers[String(hk)] = String(hv);
          });
        }

        let bodyPayload;
        if (method !== 'GET' && method !== 'HEAD' && p.body !== undefined && p.body !== null && String(p.body).trim() !== '') {
          if (typeof p.body === 'object') {
            bodyPayload = JSON.stringify(p.body);
            if (!headers['Content-Type']) headers['Content-Type'] = 'application/json';
          } else {
            const rawBody = String(p.body);
            bodyPayload = rawBody;
            if (!headers['Content-Type']) {
              try {
                JSON.parse(rawBody);
                headers['Content-Type'] = 'application/json';
              } catch (e) {
                headers['Content-Type'] = 'text/plain; charset=utf-8';
              }
            }
          }
        }

        const reqCtrl = new AbortController();
        let timedOut = false;
        const onParentAbort = () => reqCtrl.abort();
        if (signal) {
          if (signal.aborted) {
            const err = new Error('Makro durduruldu');
            err.code = 'ABORTED';
            throw err;
          }
          signal.addEventListener('abort', onParentAbort, { once: true });
        }
        const timer = setTimeout(() => {
          timedOut = true;
          reqCtrl.abort();
        }, timeoutMs);

        try {
          const resp = await fetch(parsedUrl.href, {
            method,
            headers,
            body: bodyPayload,
            signal: reqCtrl.signal,
          });
          const text = await resp.text();
          const varKey = String(p.saveToVar || '').trim();
          if (varKey) {
            const trimmed = text.trim();
            if (p.saveMode === 'status' || !trimmed) {
              runCtx.vars.set(varKey, resp.status);
            } else {
              runCtx.vars.set(varKey, trimmed.slice(0, 500));
            }
            runCtx.vars.set(`${varKey}_status`, resp.status);
          }
        } catch (err) {
          if (signal && signal.aborted) {
            const abortErr = new Error('Makro durduruldu');
            abortErr.code = 'ABORTED';
            throw abortErr;
          }
          if (timedOut) {
            throw new Error('HTTP isteği zaman aşımına uğradı (10 sn)');
          }
          throw new Error('HTTP isteği başarısız oldu');
        } finally {
          clearTimeout(timer);
          if (signal) signal.removeEventListener('abort', onParentAbort);
        }
        return;
      }

      case 'run_cmd': {
        const command = String(p.command || p.script || p.cmd || '').trim();
        if (!command) return;
        const timeoutMs = clampNum(p.timeoutMs, 500, 120000, 15000);
        const out = await execPowerShellEncoded(command, timeoutMs, signal);
        const varKey = String(p.saveToVar || '').trim();
        if (varKey) {
          runCtx.vars.set(varKey, out.slice(0, 500));
        }
        return;
      }

      default:
        return;
    }
  }

  function normalizeGraph(raw) {
    if (!raw || typeof raw !== 'object') {
      throw new Error('Geçersiz makro grafiği');
    }
    const nodes = Array.isArray(raw.nodes) ? raw.nodes.filter((n) => n && n.id && n.type) : [];
    const edges = Array.isArray(raw.edges)
      ? raw.edges.filter((e) => e && e.fromNode && e.toNode)
      : [];
    const startNode = nodes.find((n) => n.type === 'start');
    if (!startNode) {
      throw new Error('Makroda Başlat (start) düğümü bulunamadı');
    }
    const repeatInfinite = Boolean(raw.repeatInfinite);
    const repeatDelayMs = Math.max(15, Math.round(clampNum(raw.repeatDelayMs, 15, 60000, 100)));
    return {
      id: String(raw.id || 'live_test'),
      name: String(raw.name || 'Makro'),
      repeatInfinite,
      repeatDelayMs,
      nodes,
      edges,
      startNode,
    };
  }

  async function executeNormalizedGraph(graph, runCtx, depth) {
    const nodeMap = new Map();
    graph.nodes.forEach((n) => nodeMap.set(n.id, n));

    const outEdgeMap = new Map();
    graph.edges.forEach((e) => {
      const pin = String(e.fromPin || 'out');
      const key = `${e.fromNode}::${pin}`;
      if (!outEdgeMap.has(key)) {
        outEdgeMap.set(key, e.toNode);
      }
    });

    const getNextNode = (nodeId, pin) => {
      const targetId = outEdgeMap.get(`${nodeId}::${pin}`);
      return targetId ? nodeMap.get(targetId) || null : null;
    };

    const traverse = async (startFrom) => {
      let cur = startFrom;
      while (cur) {
        if (runCtx.signal.aborted) {
          const err = new Error('Makro durduruldu');
          err.code = 'ABORTED';
          throw err;
        }
        runCtx.steps += 1;
        if (!runCtx.isInfinite && runCtx.steps > MAX_EXEC_STEPS) {
          throw new Error(`Sonsuz döngü koruması: ${MAX_EXEC_STEPS} adım sınırı aşıldı`);
        }
        if (activeRun === runCtx) {
          lastStatus.currentNodeId = cur.id;
          lastStatus.stepsExecuted = runCtx.steps;
        }

        if (cur.type === 'loop') {
          const p = (cur.params && typeof cur.params === 'object') ? cur.params : {};
          const isLoopInfinite = Boolean(p.infinite) || Boolean(runCtx.repeatLoopContinuous);
          const bodyNode = getNextNode(cur.id, 'body');
          if (isLoopInfinite) {
            runCtx.isInfinite = true;
            while (true) {
              if (runCtx.signal.aborted) {
                const err = new Error('Makro durduruldu');
                err.code = 'ABORTED';
                throw err;
              }
              const iterStart = Date.now();
              if (bodyNode) {
                await traverse(bodyNode);
              } else {
                runCtx.steps += 1;
              }
              const elapsed = Date.now() - iterStart;
              if (elapsed < 15) {
                await abortableSleep(15 - elapsed, runCtx.signal);
              }
            }
          } else {
            const count = Math.round(clampNum(p.count, 0, MAX_EXEC_STEPS, 3));
            for (let i = 0; i < count; i++) {
              if (runCtx.signal.aborted) {
                const err = new Error('Makro durduruldu');
                err.code = 'ABORTED';
                throw err;
              }
              if (bodyNode) {
                await traverse(bodyNode);
              } else {
                runCtx.steps += 1;
                if (!runCtx.isInfinite && runCtx.steps > MAX_EXEC_STEPS) {
                  throw new Error(`Sonsuz döngü koruması: ${MAX_EXEC_STEPS} adım sınırı aşıldı`);
                }
              }
            }
          }
          cur = getNextNode(cur.id, 'done');
          continue;
        }

        if (cur.type === 'sequence') {
          const pins = ['then0', 'then1', 'then2'];
          for (let i = 0; i < pins.length; i++) {
            if (runCtx.signal.aborted) {
              const err = new Error('Makro durduruldu');
              err.code = 'ABORTED';
              throw err;
            }
            const branchNode = getNextNode(cur.id, pins[i]);
            if (branchNode) {
              await traverse(branchNode);
            }
          }
          return;
        }

        if (cur.type === 'branch' || cur.type === 'if_else' || cur.type === 'if-else') {
          const p = (cur.params && typeof cur.params === 'object') ? cur.params : {};
          const nodeScope = graph.id && graph.id !== runCtx.macroId ? `${graph.id}::${cur.id}` : cur.id;
          const matched = await evaluateCondition(p, runCtx, nodeScope);
          cur = getNextNode(cur.id, matched ? 'true' : 'false');
          continue;
        }

        if (cur.type === 'wait_until') {
          const p = (cur.params && typeof cur.params === 'object') ? cur.params : {};
          const nodeScope = graph.id && graph.id !== runCtx.macroId ? `${graph.id}::${cur.id}` : cur.id;
          const intervalMs = clampNum(p.intervalMs, 50, 60000, 250);
          const timeoutMs = clampNum(p.timeoutMs, 100, 600000, 10000);
          const deadline = Date.now() + timeoutMs;
          let matched = false;
          while (true) {
            if (runCtx.signal.aborted) {
              const err = new Error('Makro durduruldu');
              err.code = 'ABORTED';
              throw err;
            }
            matched = await evaluateCondition(p, runCtx, nodeScope);
            if (matched) break;
            const remaining = deadline - Date.now();
            if (remaining <= 0) break;
            await abortableSleep(Math.min(intervalMs, remaining), runCtx.signal);
          }
          cur = getNextNode(cur.id, matched ? 'matched' : 'timeout');
          continue;
        }

        if (cur.type === 'random_branch') {
          const candidates = ['out0', 'out1', 'out2']
            .map((pin) => getNextNode(cur.id, pin))
            .filter(Boolean);
          if (!candidates.length) {
            cur = null;
            continue;
          }
          cur = candidates[Math.floor(Math.random() * candidates.length)];
          continue;
        }

        if (cur.type === 'run_submacro') {
          const p = (cur.params && typeof cur.params === 'object') ? cur.params : {};
          const targetId = String(p.macroId || '').trim();
          if (targetId) {
            if (depth >= MAX_SUBMACRO_DEPTH) {
              throw new Error(`Alt makro derinlik sınırı aşıldı (maksimum ${MAX_SUBMACRO_DEPTH})`);
            }
            const list = typeof getMacrosFn === 'function' ? getMacrosFn() : [];
            const found = Array.isArray(list) ? list.find((m) => m && m.id === targetId) : null;
            if (!found) {
              throw new Error('Alt makro bulunamadı');
            }
            const subGraph = normalizeGraph(found);
            await executeNormalizedGraph(subGraph, runCtx, depth + 1);
          }
          cur = getNextNode(cur.id, 'out');
          continue;
        }

        await executeSingleNode(cur, runCtx);
        cur = getNextNode(cur.id, 'out');
      }
    };

    await traverse(graph.startNode);
  }

  async function stop() {
    const cur = activeRun;
    if (cur) {
      cur.ctrl.abort();
      activeRun = null;
    }
    lastStatus = {
      ...lastStatus,
      running: false,
      currentNodeId: null,
    };
    if (workerPs) {
      await sendWorkerCmd({ op: 'reset_key_toggles', scope: '' }, 1500).catch(() => {});
    }
    await releaseAllInputs();
    return { ok: true };
  }

  function runGraph(rawGraph, options = {}) {
    const graph = normalizeGraph(rawGraph);
    if (activeRun) {
      activeRun.ctrl.abort();
      activeRun = null;
    }

    const forceRepeat = Boolean(options && options.forceRepeat);
    const repeatLoopContinuous = Boolean(options && options.repeatLoopContinuous);
    const shouldRepeat = Boolean(graph.repeatInfinite || forceRepeat);
    const repeatDelayMs = Math.max(15, Math.round(clampNum(graph.repeatDelayMs, 15, 60000, 100)));
    const hasInfiniteLoop = graph.nodes.some(
      (n) => n.type === 'loop' && Boolean((n.params && n.params.infinite) || repeatLoopContinuous)
    );

    const runId = 'run_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
    const ctrl = new AbortController();
    const runCtx = {
      runId,
      macroId: graph.id,
      ctrl,
      signal: ctrl.signal,
      steps: 0,
      vars: new Map(),
      isInfinite: shouldRepeat || hasInfiniteLoop,
      repeatLoopContinuous,
    };
    activeRun = runCtx;
    lastStatus = {
      running: true,
      runId,
      activeMacroId: graph.id,
      currentNodeId: graph.startNode.id,
      stepsExecuted: 0,
      lastError: null,
    };

    (async () => {
      try {
        await releaseAllInputs();
        if (workerPs) {
          await sendWorkerCmd({ op: 'reset_key_toggles', scope: String(graph.id) }, 1500).catch(() => {});
        }
        while (true) {
          runCtx.vars.clear();
          await executeNormalizedGraph(graph, runCtx, 0);
          if (!shouldRepeat || runCtx.signal.aborted) break;
          await abortableSleep(repeatDelayMs, runCtx.signal);
        }
      } catch (err) {
        if (err && err.code !== STOP_SIGNAL && err.code !== 'ABORTED') {
          if (activeRun === runCtx) {
            lastStatus.lastError = err.message || 'Makro çalışma hatası';
          }
        }
      } finally {
        await releaseAllInputs();
        if (activeRun === runCtx) {
          activeRun = null;
          lastStatus = {
            ...lastStatus,
            running: false,
            currentNodeId: null,
            stepsExecuted: runCtx.steps,
          };
        }
      }
    })();

    return { ok: true, runId };
  }

  function getStatus() {
    return {
      running: Boolean(activeRun),
      runId: lastStatus.runId,
      activeMacroId: activeRun ? activeRun.macroId : null,
      currentNodeId: activeRun ? lastStatus.currentNodeId : null,
      stepsExecuted: lastStatus.stepsExecuted,
      lastError: lastStatus.lastError,
    };
  }

  function getCatalog() {
    const known = new Set(CONTROL_ACTION_CATALOG.map((item) => item.id));
    const extras = Object.keys(actionsMap)
      .filter((k) => !known.has(k))
      .map((k) => ({ id: k, label: k, category: 'other' }));
    return {
      ok: true,
      nodes: NODE_CATALOG,
      controlCategories: CONTROL_CATEGORIES,
      controlActions: [...CONTROL_ACTION_CATALOG, ...extras],
    };
  }

  function cleanup() {
    cleaningUp = true;
    if (activeRun) {
      activeRun.ctrl.abort();
      activeRun = null;
    }
    shutdownWorker();
  }

  process.on('exit', cleanup);

  return {
    runGraph,
    stop,
    getStatus,
    getCatalog,
    getCursorPosition,
    getPixelColor,
    getActiveWindow,
    releaseAllInputs,
    cleanup,
  };
}

module.exports = {
  createMacroEngine,
  NODE_CATALOG,
  CONTROL_CATEGORIES,
  CONTROL_ACTION_CATALOG,
};
