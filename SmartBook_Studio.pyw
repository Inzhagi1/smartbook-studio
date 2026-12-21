"""Native Windows Desktop Application for SmartBook Studio (WebView2, zero browser)."""

from __future__ import annotations

import ctypes
import os
import sys
import threading
import time
import urllib.request
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE_DIR))


def _fatal(msg: str) -> None:
    try:
        ctypes.windll.user32.MessageBoxW(0, str(msg), "SmartBook Studio", 0x10)
    except Exception:
        pass

# pythonw.exe on Windows sets sys.stdout and sys.stderr to None; pywebview/HTTPServer need valid streams
_log_dir = Path(os.environ.get("LOCALAPPDATA", str(BASE_DIR))) / "SmartBookStudio"
_log_dir.mkdir(parents=True, exist_ok=True)
if sys.stdout is None or sys.stderr is None:
    _log_f = open(_log_dir / "studio.log", "a", encoding="utf-8", buffering=1)
    if sys.stdout is None:
        sys.stdout = _log_f
    if sys.stderr is None:
        sys.stderr = _log_f

try:
    import webview
except Exception as e:
    _fatal(f"WebView2 اجرا نشد: {e}")
    raise SystemExit(1)

try:
    import app_server
    import pdf_ingestor
except Exception as e:
    _fatal(f"بارگذاری سرور محلی ناموفق بود: {e}")
    raise SystemExit(1)


def _set_windows_app_id() -> None:
    if sys.platform == "win32":
        try:
            ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID("SmartBookStudio.DesktopApp.1")
        except Exception:
            pass


def _wait_ready(port: int) -> None:
    for _ in range(30):
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/status", timeout=1.0) as r:
                if r.status == 200:
                    return
        except Exception:
            time.sleep(0.1)


def _has_active_ingest() -> bool:
    with pdf_ingestor.JOBS_LOCK:
        return any(j.get("status") in ("queued", "processing") for j in pdf_ingestor.INGEST_JOBS.values())


_MAIN_WINDOW = None


class StudioNativeApi:
    """Bridge exposed to frontend for native Windows file dialogs (no window attr!)."""

    def pick_pdf_file(self) -> str:
        if _MAIN_WINDOW is None:
            return ""
        try:
            file_types = ("PDF Files (*.pdf)", "All files (*.*)")
            res = _MAIN_WINDOW.create_file_dialog(webview.FileDialog.OPEN, allow_multiple=False, file_types=file_types)
            if res and len(res) > 0:
                return str(res[0])
        except Exception:
            pass
        return ""


def main() -> None:
    global _MAIN_WINDOW
    _set_windows_app_id()

    port = int(os.environ.get("PORT", str(app_server.DEFAULT_PORT)))
    srv, actual_port = app_server.start_server(port)
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    _wait_ready(actual_port)

    url = f"http://127.0.0.1:{actual_port}/?v={int(time.time())}"
    icon_path = BASE_DIR / "smartbook_app.ico"
    if not icon_path.exists():
        icon_path = BASE_DIR / "smartbook.ico"
    storage_dir = Path(os.environ.get("LOCALAPPDATA", str(BASE_DIR))) / "SmartBookStudio" / "WebView2"
    storage_dir.mkdir(parents=True, exist_ok=True)

    api = StudioNativeApi()
    _MAIN_WINDOW = webview.create_window(
        title="SmartBook Studio — Zotero + AI Academic Library",
        url=url,
        js_api=api,
        width=1440,
        height=900,
        min_size=(980, 640),
        resizable=True,
        background_color="#F8FAFC",
        text_select=True,
        zoomable=True,
    )

    def _allow_mic_on_ready() -> None:
        try:
            from System import Action
            from webview.platforms import winforms
            from Microsoft.Web.WebView2.Core import (
                CoreWebView2PermissionKind,
                CoreWebView2PermissionState,
            )

            bv = winforms.BrowserView.instances.get(_MAIN_WINDOW.uid)
            if not bv:
                return

            def _attach():
                try:
                    ec = getattr(bv, "browser", None)
                    wv = getattr(ec, "webview", None)
                    core = getattr(wv, "CoreWebView2", None)
                    if not core:
                        return

                    def _on_perm(sender, args):
                        try:
                            if (
                                args.PermissionKind == CoreWebView2PermissionKind.Microphone
                                and str(args.Uri).startswith(f"http://127.0.0.1:{actual_port}/")
                            ):
                                args.State = CoreWebView2PermissionState.Allow
                                args.Handled = True
                        except Exception:
                            pass

                    core.PermissionRequested += _on_perm
                except Exception:
                    pass

            bv.Invoke(Action(_attach))
        except Exception:
            pass

    _MAIN_WINDOW.events.loaded += _allow_mic_on_ready

    try:
        try:
            webview.start(
                gui="edgechromium",
                private_mode=False,
                storage_path=str(storage_dir),
                icon=str(icon_path) if icon_path.exists() else None,
            )
        except Exception as e:
            _fatal(f"خطا در اجرای پنجرهٔ برنامه: {e}")
    finally:
        # Finish any in-progress PDF ingestion before shutting down server
        for _ in range(120):
            if not _has_active_ingest():
                break
            time.sleep(0.5)
        try:
            srv.shutdown()
            srv.server_close()
        except Exception:
            pass


if __name__ == "__main__":
    main()
