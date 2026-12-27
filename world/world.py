#!/usr/bin/env python3
"""Shows a world played by a plugin. Needs nothing but Python 3.

    python3 world/world.py               opens the dungeon in a window of its own
    python3 world/world.py --no-window   only serves it, for OBS: a Browser Source at http://localhost:8088/dungeon/

It takes OSC from the plugins (source/engine/OscFeed.h) on UDP port 9000, and passes it on to the pages it serves. Only this
computer can reach it. Ctrl-C stops it.
"""
import json
import os
import queue
import shutil
import socket
import struct
import subprocess
import sys
import threading
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
OSC, WEB = 9000, 8088
listeners, lock = set(), threading.Lock()


def text(data, at):
    end = data.index(b"\0", at)
    return data[at:end].decode("ascii"), (end + 4) & ~3


def messages(data):
    """Every (address, [numbers]) in an OSC packet, bundles opened up."""
    if data[:8] == b"#bundle\0":
        at = 16
        while at + 4 <= len(data):
            size = struct.unpack_from(">i", data, at)[0]
            if size <= 0 or at + 4 + size > len(data):
                return
            yield from messages(data[at + 4:at + 4 + size])
            at += 4 + size
        return
    address, at = text(data, 0)
    kinds, at = text(data, at)
    values = []
    for kind in kinds[1:]:
        if kind not in "fi":
            return
        values.append(struct.unpack_from(">" + kind, data, at)[0])
        at += 4
    yield address, values


def packet(data):
    """One packet, as what the pages take: { plugin: { controls, readings } }."""
    said = {}
    for address, values in messages(data):
        parts = address.strip("/").split("/")
        if len(parts) == 3 and parts[1] == "param" and values:
            said.setdefault(parts[0], {}).setdefault("controls", {})[parts[2]] = values[0]
        elif len(parts) == 2:
            said.setdefault(parts[0], {}).setdefault("readings", {})[parts[1]] = values
    return said


def hear(udp):
    met = set()
    while True:
        try:
            said = packet(udp.recv(65536))
        except (ValueError, struct.error, UnicodeDecodeError, OSError):
            continue   # not OSC, or cut short
        for plugin, what in said.items():
            if plugin not in met:
                met.add(plugin)
                print(f"==> Hearing {plugin}", flush=True)
            line = json.dumps({"plugin": plugin, **what})
            with lock:
                for each in listeners:
                    if each.full():   # a page that has stopped taking it gets the newest
                        try:
                            each.get_nowait()
                        except queue.Empty:
                            pass
                    each.put_nowait(line)


class Pages(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript"}

    def __init__(self, *args, **more):
        super().__init__(*args, directory=HERE, **more)

    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        if self.path != "/feed":
            return super().do_GET()
        mine = queue.Queue(90)
        with lock:
            listeners.add(mine)
        try:
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.end_headers()
            while True:
                try:
                    line = f"data: {mine.get(timeout=5)}\n\n"
                except queue.Empty:
                    line = ":\n\n"   # still here: finds out if the page has gone
                self.wfile.write(line.encode())
                self.wfile.flush()
        except OSError:
            pass
        finally:
            with lock:
                listeners.discard(mine)


class Server(ThreadingHTTPServer):
    daemon_threads = True

    def handle_error(self, *args):
        pass   # a page that was closed


def window(address):
    """Its own Chrome, told to go on drawing when another window has the click or is on top."""
    chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    if not os.path.exists(chrome):
        chrome = shutil.which("google-chrome") or shutil.which("chromium") or shutil.which("chromium-browser")
    if not chrome:
        webbrowser.open(address)
        return
    profile = os.path.join(os.path.expanduser("~/Library/Caches" if sys.platform == "darwin" else "~/.cache"), "rumination-worlds")
    subprocess.Popen([chrome, f"--app={address}", f"--user-data-dir={profile}", "--window-size=1152,676", "--no-first-run", "--no-default-browser-check",
                      "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--disable-background-timer-throttling"],
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)


def main():
    udp = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        udp.bind(("127.0.0.1", OSC))
        web = Server(("127.0.0.1", WEB), Pages)
    except OSError as error:
        sys.exit(f"error: port {OSC} or {WEB} is in use ({error.strerror}). Is world.py already running in another Terminal window?")
    threading.Thread(target=hear, args=(udp,), daemon=True).start()
    address = f"http://localhost:{WEB}/dungeon/"
    print(f"==> The dungeon is at {address}\n==> Waiting for a plugin. Ctrl-C stops this", flush=True)
    if "--no-window" not in sys.argv[1:]:
        window(address)
    try:
        web.serve_forever()
    except KeyboardInterrupt:
        print()


if __name__ == "__main__":
    main()
