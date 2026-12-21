"""Create Windows Desktop and Start Menu shortcuts for SmartBook Studio
with the custom 3D icon and matching AppUserModelID so the taskbar never
shows the generic Python icon."""

from __future__ import annotations

import ctypes
import subprocess
import sys
from ctypes import POINTER, byref, c_void_p, c_wchar_p, wintypes
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
APP_ID = "SmartBookStudio.DesktopApp.1"


class _GUID(ctypes.Structure):
    _fields_ = [
        ("Data1", wintypes.DWORD),
        ("Data2", wintypes.WORD),
        ("Data3", wintypes.WORD),
        ("Data4", wintypes.BYTE * 8),
    ]

    @classmethod
    def from_str(cls, s: str) -> "_GUID":
        g = cls()
        ctypes.windll.ole32.CLSIDFromString(c_wchar_p(s), byref(g))
        return g


class _PROPERTYKEY(ctypes.Structure):
    _fields_ = [("fmtid", _GUID), ("pid", wintypes.DWORD)]


class _PROPVARIANT(ctypes.Structure):
    _fields_ = [
        ("vt", wintypes.USHORT),
        ("r1", wintypes.WORD),
        ("r2", wintypes.WORD),
        ("r3", wintypes.WORD),
        ("pwszVal", c_wchar_p),
        ("pad", wintypes.DWORD * 2),
    ]


def _stamp_app_id(lnk_path: Path, app_id: str) -> None:
    if sys.platform != "win32":
        return
    vt_lpwstr = 31
    gps_readwrite = 2
    pkey = _PROPERTYKEY(_GUID.from_str("{9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3}"), 5)
    iid = _GUID.from_str("{886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99}")
    ole32 = ctypes.windll.ole32
    ole32.CoInitialize(None)
    store = c_void_p()
    hr = ctypes.windll.shell32.SHGetPropertyStoreFromParsingName(
        str(lnk_path), None, gps_readwrite, byref(iid), byref(store)
    )
    if hr != 0:
        raise OSError(f"Failed to open shortcut property store: 0x{hr & 0xffffffff:08x}")
    vtable = ctypes.cast(ctypes.cast(store, POINTER(c_void_p)).contents, POINTER(c_void_p))
    set_value = ctypes.WINFUNCTYPE(ctypes.c_long, c_void_p, POINTER(_PROPERTYKEY), POINTER(_PROPVARIANT))(vtable[6])
    commit = ctypes.WINFUNCTYPE(ctypes.c_long, c_void_p)(vtable[7])
    release = ctypes.WINFUNCTYPE(ctypes.c_ulong, c_void_p)(vtable[2])
    pv = _PROPVARIANT()
    pv.vt = vt_lpwstr
    pv.pwszVal = app_id
    try:
        if set_value(store, byref(pkey), byref(pv)) != 0 or commit(store) != 0:
            raise OSError("Failed to write AppUserModelID to shortcut")
    finally:
        release(store)


def create_shortcuts() -> None:
    if sys.platform != "win32":
        print("Shortcuts helper is only for Windows.")
        return
    pythonw = Path(sys.executable).with_name("pythonw.exe")
    if not pythonw.exists():
        pythonw = Path(sys.executable)
    script = BASE_DIR / "SmartBook_Studio.pyw"
    icon = BASE_DIR / "smartbook_app.ico"
    if not icon.exists():
        icon = BASE_DIR / "smartbook.ico"

    targets = [
        Path.home() / "Desktop" / "SmartBook Studio.lnk",
        Path.home() / "AppData" / "Roaming" / "Microsoft" / "Windows" / "Start Menu" / "Programs" / "SmartBook Studio.lnk",
    ]
    ps_escape = lambda s: str(s).replace("'", "''")
    for lnk in targets:
        lnk.parent.mkdir(parents=True, exist_ok=True)
        ps_cmd = (
            "$w = New-Object -ComObject WScript.Shell; "
            f"$s = $w.CreateShortcut('{ps_escape(lnk)}'); "
            f"$s.TargetPath = '{ps_escape(pythonw)}'; "
            f"$s.Arguments = '\"{ps_escape(script)}\"'; "
            f"$s.WorkingDirectory = '{ps_escape(BASE_DIR)}'; "
            f"$s.IconLocation = '{ps_escape(icon)},0'; "
            "$s.Description = 'SmartBook Studio'; "
            "$s.Save()"
        )
        subprocess.run(["powershell", "-NoProfile", "-Command", ps_cmd], check=True)
        _stamp_app_id(lnk, APP_ID)
        print(f"Created shortcut with custom icon & AppID: {lnk}")

    subprocess.run(["ie4uinit.exe", "-show"], check=False)


if __name__ == "__main__":
    create_shortcuts()
