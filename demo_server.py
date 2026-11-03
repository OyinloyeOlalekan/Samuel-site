#!/usr/bin/env python3
"""
Local demo of the whole system. Run:  python3 demo_server.py   then open http://localhost:8000

  /          the website (built from demo/data)
  /admin     a mini CMS: add, edit, delete works and pages; see subscribers, messages and orders
  /api/*     what the site's forms and mock checkout talk to

It mirrors the real setup: saving in the admin = a "commit" to the data files, then the site is rebuilt.
Nothing leaves your computer. Your real data/ folder is never touched (the demo works on a copy).
Python 3 standard library only (Pillow is used for resizing uploads if you have it).
"""
import base64, csv, http.server, io, json, os, re, shutil, subprocess, sys, threading, time, uuid

ROOT = os.path.dirname(os.path.abspath(__file__))
DEMO = os.path.join(ROOT, "demo")
DDATA = os.path.join(DEMO, "data")      # working copy of data/
STORE = os.path.join(DEMO, "store")     # subscribers, messages, orders
OUT = os.path.join(DEMO, "site")        # the built demo website
PORT = int(os.environ.get("PORT", "8000"))
LOCK = threading.Lock()

SAMPLE_PRICES = ["N1,500,000", "N2,200,000", "N950,000", "N3,000,000", "N1,200,000", "N1,800,000"]


def jload(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return default


def jsave(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    os.replace(tmp, path)


def setup():
    os.makedirs(STORE, exist_ok=True)
    if not os.path.isdir(DDATA):
        shutil.copytree(os.path.join(ROOT, "data"), DDATA)
        works = jload(os.path.join(DDATA, "works.json"), [])
        k = 0
        for w in works:
            if k < len(SAMPLE_PRICES) and w.get("status") in (None, "", "available"):
                w["price"] = SAMPLE_PRICES[k].replace("N", "₦"); k += 1
        jsave(os.path.join(DDATA, "works.json"), works)


def build():
    env = dict(os.environ, DATA_DIR=DDATA, OUT=OUT, DEMO_API="/api")
    r = subprocess.run([sys.executable, os.path.join(ROOT, "build.py")], env=env, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(r.stderr[-800:])


EMAIL = re.compile(r"^\S+@\S+\.\S+$")


def clean(v, n=2000):
    return str(v or "").strip()[:n]


def save_image(name, b64):
    ext = os.path.splitext(name.lower())[1]
    if ext not in (".jpg", ".jpeg", ".png", ".webp"):
        raise ValueError("Use a JPG, PNG or WEBP image.")
    base = re.sub(r"[^a-z0-9]+", "-", os.path.splitext(name.lower())[0]).strip("-") or "image"
    fn = base + ext
    folder = os.path.join(ROOT, "img")
    if os.path.exists(os.path.join(folder, fn)):
        fn = f"{base}-{int(time.time())}{ext}"
    raw = base64.b64decode(b64.split(",")[-1])
    path = os.path.join(folder, fn)
    try:
        from PIL import Image
        im = Image.open(io.BytesIO(raw))
        im.thumbnail((2000, 2000))
        if ext in (".jpg", ".jpeg"):
            im = im.convert("RGB")
        im.save(path, quality=88)
    except ImportError:
        open(path, "wb").write(raw)     # no Pillow: saved as uploaded (keep photos under 2000 px yourself)
    return "/img/" + fn


class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=OUT, **k)

    def log_message(self, fmt, *a):
        pass

    def send_json(self, obj, code=200):
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def body(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n > 14_000_000:
            raise ValueError("File too large.")
        return json.loads(self.rfile.read(n) or b"{}")

    def end_headers(self):
        if self.path and not self.path.startswith("/img/"):
            self.send_header("Cache-Control", "no-store")
        super().end_headers()

    # ---------- GET ----------
    def do_GET(self):
        p = self.path.split("?")[0]
        if p in ("/admin", "/admin/"):
            data = open(os.path.join(DEMO, "admin.html"), "rb").read()
            self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(data))); self.end_headers(); self.wfile.write(data); return
        if p == "/admin/api/state":
            return self.send_json({
                "works": jload(os.path.join(DDATA, "works.json"), []),
                "pages": jload(os.path.join(DDATA, "pages.json"), []),
                "subscribers": jload(os.path.join(STORE, "subscribers.json"), []),
                "messages": jload(os.path.join(STORE, "messages.json"), []),
                "orders": jload(os.path.join(STORE, "orders.json"), []),
            })
        if p == "/admin/api/subscribers.csv":
            buf = io.StringIO(); w = csv.writer(buf); w.writerow(["time", "first", "last", "email"])
            for s in jload(os.path.join(STORE, "subscribers.json"), []):
                w.writerow([s.get("time"), s.get("first"), s.get("last"), s.get("email")])
            data = buf.getvalue().encode()
            self.send_response(200); self.send_header("Content-Type", "text/csv")
            self.send_header("Content-Disposition", "attachment; filename=subscribers.csv")
            self.send_header("Content-Length", str(len(data))); self.end_headers(); self.wfile.write(data); return
        return super().do_GET()

    # ---------- POST ----------
    def do_POST(self):
        p = self.path.split("?")[0]
        try:
            d = self.body()
            with LOCK:
                now = time.strftime("%Y-%m-%d %H:%M")
                if p == "/api/subscribe":
                    if not EMAIL.match(clean(d.get("email"), 200)):
                        return self.send_json({"ok": False, "error": "email"}, 400)
                    f = os.path.join(STORE, "subscribers.json"); L = jload(f, [])
                    email = clean(d["email"], 200).lower()
                    if not any(s["email"] == email for s in L):
                        L.append({"time": now, "first": clean(d.get("first"), 100), "last": clean(d.get("last"), 100), "email": email})
                        jsave(f, L)
                    return self.send_json({"ok": True})
                if p == "/api/contact":
                    if not EMAIL.match(clean(d.get("email"), 200)) or not clean(d.get("message")):
                        return self.send_json({"ok": False}, 400)
                    f = os.path.join(STORE, "messages.json"); L = jload(f, [])
                    L.append({"time": now, "name": (clean(d.get("first"), 100) + " " + clean(d.get("last"), 100)).strip(),
                              "email": clean(d["email"], 200), "message": clean(d.get("message"))})
                    jsave(f, L)
                    return self.send_json({"ok": True})
                if p == "/api/order":
                    if not EMAIL.match(clean(d.get("email"), 200)) or not clean(d.get("name")):
                        return self.send_json({"ok": False}, 400)
                    f = os.path.join(STORE, "orders.json"); L = jload(f, [])
                    ref = "DEMO-" + uuid.uuid4().hex[:6].upper()
                    L.append({"time": now, "ref": ref, "slug": clean(d.get("slug"), 200), "title": clean(d.get("title"), 200),
                              "price": clean(d.get("price"), 50), "name": clean(d.get("name"), 200), "email": clean(d["email"], 200),
                              "address": clean(d.get("address"), 500), "status": "paid"})
                    jsave(f, L)
                    return self.send_json({"ok": True, "ref": ref})
                # ----- admin -----
                if p in ("/admin/api/works", "/admin/api/pages"):
                    if not isinstance(d, list):
                        return self.send_json({"ok": False, "error": "list expected"}, 400)
                    jsave(os.path.join(DDATA, "works.json" if p.endswith("works") else "pages.json"), d)
                    build()
                    return self.send_json({"ok": True})
                if p == "/admin/api/upload":
                    return self.send_json({"ok": True, "path": save_image(clean(d.get("name"), 200), d.get("data", ""))})
                if p == "/admin/api/mark-sold":
                    wf = os.path.join(DDATA, "works.json"); W = jload(wf, [])
                    slug = clean(d.get("slug"), 200)
                    # build.py makes a slug from the title when one is not stored, so match both ways
                    for w in W:
                        s = w.get("slug") or re.sub(r"[^a-z0-9]+", "-", w.get("title", "").lower()).strip("-")
                        if s == slug:
                            w["status"] = "sold"
                    jsave(wf, W)
                    build()
                    return self.send_json({"ok": True})
            return self.send_json({"ok": False, "error": "not found"}, 404)
        except Exception as ex:   # demo server: show the real error in the admin
            return self.send_json({"ok": False, "error": str(ex)}, 500)


if __name__ == "__main__":
    setup()
    build()
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), H)
    print(f"\n  Website: http://localhost:{PORT}\n  Admin:   http://localhost:{PORT}/admin\n  Stop with Ctrl+C\n")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
