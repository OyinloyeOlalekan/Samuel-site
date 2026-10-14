import os, shutil, json, html, re, datetime

try:
    from PIL import Image          # optional: makes small WebP copies of every photo so pages load fast
except ImportError:
    Image = None

SRC = os.path.dirname(os.path.abspath(__file__))
ROOT = SRC
SITE = os.environ.get("OUT") or os.path.join(ROOT, "dist")      # the finished website (this folder is what gets hosted)
PUB = os.environ.get("PUB_DIR", "")                              # optional: also write a copy wrapped for the preview tool
shutil.rmtree(SITE, ignore_errors=True)
os.makedirs(SITE)

DATA = os.environ.get("DATA_DIR") or os.path.join(SRC, "data")
DEMO_API = os.environ.get("DEMO_API", "")   # set only by the local demo server (demo_server.py)


def load(name):
    return json.load(open(os.path.join(DATA, name), encoding="utf-8"))


def load_optional(name, default):
    try:
        return load(name)
    except FileNotFoundError:
        return default


C = load("site.json")
C.update(load("artist.json"))
C.update(load("home.json"))
C["works"] = load("works.json")
C["site"].update(load("contact.json"))
S = C["site"]
NAME = S["name"]
e = html.escape
SITE_URL = (os.environ.get("SITE_URL") or S.get("site_url") or "https://www.example.com").rstrip("/")   # the real web address, set in data/contact.json
CLEAN = os.environ.get("CLEAN_URLS") == "1"     # production build for Cloudflare Pages: links without ".html"
TODAY = datetime.date.today().isoformat()
if "example.com" in SITE_URL:
    print("NOTE: site_url in data/contact.json is still the placeholder; set it before launch (canonical links and the sitemap use it)")

# ---------- the three layouts the client can choose from ----------
# key, label, folder ("" = the site root), one-line description, colour theme it opens with
LAYOUTS = [
    ("original", "Original", "original", "Top menu and a full-screen slideshow", "white"),
    ("gallery", "Gallery", "", "Dark, large type, paintings burn into view", "ember"),
    ("salon", "Salon", "salon", "Side menu, one large painting after another", "paper"),
]
NATIVE = {"original": "white", "gallery": "ember", "salon": "ember"}   # the colours each stylesheet has built in
THEMES = "ember|paper|sage|sky|brown|navy|white"

# ---------- extra pages added in the CMS (data/pages.json) ----------
RESERVED = {"index", "artist", "works", "contact", "cv", "subscribe"}
EXTRA = []
_used = set(RESERVED)
for _p in load_optional("pages.json", []):
    if not str(_p.get("title") or "").strip():
        continue
    _base = re.sub(r"[^a-z0-9]+", "-", str(_p.get("slug") or _p["title"]).lower()).strip("-") or "page"
    _slug, _n = _base, 2
    while _slug in _used:
        _slug, _n = f"{_base}-{_n}", _n + 1
    _used.add(_slug)
    _p["slug"] = _slug
    EXTRA.append(_p)
MENU_PAGES = [p for p in EXTRA if p.get("menu", True)]
ALL_KEYS = ["index", "artist", "works", "contact", "cv", "subscribe"] + [p["slug"] for p in EXTRA]

PFX = ""                      # "" for pages in the site root, "../" for pages in a layout folder


def U(path):
    return PFX + path


# ---------- images: small WebP copies (480, 960, 1600 wide) + a placeholder colour, so pages load fast ----------
WIDTHS = [480, 960, 1600]
VAR = {}


def variants(rel, alpha=False):
    rel = rel.lstrip("/")
    if rel in VAR:
        return VAR[rel]
    src = os.path.join(SRC, rel)
    v = {"src": rel, "large": rel, "parts": [], "w": 0, "h": 0, "color": "#2a221c"}
    if Image is not None and os.path.exists(src):
        try:
            im = Image.open(src)
            w, h = im.size
            im = im.convert("RGBA" if alpha else "RGB")
            name = os.path.splitext(os.path.basename(rel))[0]
            os.makedirs(os.path.join(SITE, "img", "w"), exist_ok=True)
            parts = []
            cache = os.path.join(SRC, ".imgcache")      # re-use finished copies so rebuilds are quick
            os.makedirs(cache, exist_ok=True)
            stamp = os.path.getmtime(src)
            for x in sorted({min(x, w) for x in WIDTHS}):
                out = f"img/w/{name}-{x}.webp"
                cached = os.path.join(cache, f"{name}-{x}-{int(stamp)}-{int(alpha)}.webp")
                if not os.path.exists(cached):
                    im2 = im if x == w else im.resize((x, max(1, round(h * x / w))), Image.LANCZOS)
                    im2.save(cached, "WEBP", quality=74, method=5)
                shutil.copy(cached, os.path.join(SITE, out))
                parts.append((out, x))
            mid = next((p for p in parts if p[1] >= 900), parts[-1])
            px = im.convert("RGB").resize((1, 1), Image.BOX).getpixel((0, 0))
            v = {"src": mid[0], "large": parts[-1][0], "w": w, "h": h, "color": "#%02x%02x%02x" % px, "parts": parts}
        except Exception as ex:      # a broken image should never stop the build
            print("image skipped:", rel, ex)
    VAR[rel] = v
    return v


def img(rel, alt, sizes, high=False, alpha=False, attrs=""):
    v = variants(rel, alpha)
    ss = ""
    if v["parts"]:
        ss = f' srcset="{", ".join(f"{U(p)} {x}w" for p, x in v["parts"])}" sizes="{sizes}"'
    wh = f' width="{v["w"]}" height="{v["h"]}"' if v["w"] else ""
    load = ' fetchpriority="high" decoding="async"' if high else ' loading="lazy" decoding="async"'
    return f'<img src="{e(U(v["src"]))}"{ss}{wh} alt="{e(alt)}"{load}{attrs}>'


def ph(rel, alt, sizes, high=False, alpha=False):
    """a picture inside a box that already has the right shape and colour, so nothing jumps while it loads"""
    v = variants(rel, alpha)
    ar = f"{v['w']}/{v['h']}" if v["w"] else "4/5"
    n = f"{v['w'] / v['h']:.4f}" if v["w"] else "0.8"
    return f'<span class="ph" style="--c:{v["color"]};--ar:{ar};--n:{n}">{img(rel, alt, sizes, high, alpha)}</span>'


# ---------- icons ----------
IC_IG = '<svg class="o" viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".7" fill="currentColor"/></svg>'
IC_FB = '<svg viewBox="0 0 24 24"><path d="M13.5 21v-8h2.7l.4-3.2h-3.1V7.9c0-.9.3-1.5 1.6-1.5h1.7V3.5c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.1v2.3H7.7V13h2.7v8z"/></svg>'
IC_TT = '<svg viewBox="0 0 24 24"><path d="M12.53.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/></svg>'
IC_WA = '<svg class="o" viewBox="0 0 24 24"><path d="M3.6 20.4l1.2-4.3A8.4 8.4 0 1 1 8 19.3z"/><path d="M9.2 8.3c-.5.6-.6 1.4-.2 2.4.8 1.9 2.4 3.3 4.4 4 .9.3 1.6.1 2.1-.5l.3-.5-1.9-1-.7.7c-.9-.4-1.8-1.2-2.2-2.1l.7-.7-.9-1.9z"/></svg>'
IC_ML = '<svg class="o" viewBox="0 0 24 24"><rect x="3" y="5.5" width="18" height="13" rx="1"/><path d="M3.5 6.5l8.5 7 8.5-7"/></svg>'


def social(with_mail=False):
    soc = [f'<a href="https://www.instagram.com/{S["instagram"]}" target="_blank" rel="noopener" aria-label="Instagram">{IC_IG}</a>']
    if S.get("facebook_url"):
        soc.insert(0, f'<a href="{e(S["facebook_url"])}" target="_blank" rel="noopener" aria-label="Facebook">{IC_FB}</a>')
    soc.append(f'<a href="{e(S.get("tiktok_url") or "https://www.tiktok.com/@" + S["tiktok"])}" target="_blank" rel="noopener" aria-label="TikTok">{IC_TT}</a>')
    soc.append(f'<a href="https://wa.me/{S["whatsapp_digits"]}" target="_blank" rel="noopener" aria-label="WhatsApp">{IC_WA}</a>')
    if with_mail:
        soc.append(f'<a href="mailto:{S["email"]}" aria-label="Email">{IC_ML}</a>')
    return "".join(soc)


SOCIAL = social()
SOCIAL_M = social(True)

ARR_L = '<svg viewBox="0 0 24 16" aria-hidden="true"><path d="M23 8H2M8 2L2 8l6 6"/></svg>'
ARR_R = '<svg viewBox="0 0 24 16" aria-hidden="true"><path d="M1 8h21M16 2l6 6-6 6"/></svg>'
CHEV_R = '<svg viewBox="0 0 24 24"><path d="M9 4l8 8-8 8"/></svg>'
CHEV_L = '<svg viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8"/></svg>'
FONTS_NEW = ('<link rel="preconnect" href="https://fonts.googleapis.com">'
             '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
             '<link href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,300..500;1,6..72,300..500'
             '&family=Instrument+Sans:wght@400;500&display=swap" rel="stylesheet">')
FONTS_OLD = ('<link rel="preconnect" href="https://fonts.googleapis.com">'
             '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
             '<link href="https://fonts.googleapis.com/css2?family=Bodoni+Moda:opsz,wght@6..96,400;6..96,500&family=Poppins:wght@300;400;500&display=swap" rel="stylesheet">')


FONTS_SALON = ('<link rel="preconnect" href="https://fonts.googleapis.com">'
               '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
               '<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;1,300;1,400;1,500'
               '&family=Jost:wght@300;400;500&display=swap" rel="stylesheet">')


def cur(page, key):
    return ' aria-current="page"' if page == key else ""


# ---------- works ----------
def slugify(t):
    return re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-") or "work"


seen = set()
for w in C["works"]:
    base = w.get("slug") or slugify(w["title"])
    slug, n = base, 2
    while slug in seen:
        slug, n = f"{base}-{n}", n + 1
    seen.add(slug)
    w["slug"] = slug
    for k in ("size", "medium", "price", "buy_url"):
        w[k] = str(w.get(k) or "").strip()
    w["year"] = str(w.get("year") or "").strip()
    w["status"] = "" if w.get("status") in (None, "", "available") else w["status"]
    w["desc"] = [p for p in (w.get("desc") or []) if str(p).strip()]
    w["image"] = (w.get("image") or f"img/{slug}.jpg").lstrip("/")
    if not w["buy_url"].lower().startswith("https://"):
        w["buy_url"] = ""
BY_SLUG = {w["slug"]: w for w in C["works"]}
ALL_KEYS = ALL_KEYS + ["work-" + w["slug"] for w in C["works"]]
DIRS = ["l", "u", "r", "d"]          # images arrive from the left, below, the right and above in turn


def meta(w):
    return ", ".join(x for x in (w["medium"], w["year"]) if x)


# ---------- addresses ----------
def cl(href):
    """link as written in the HTML. With CLEAN_URLS the .html ending is dropped (Cloudflare Pages serves /works for works.html)"""
    if not CLEAN:
        return href
    m = re.match(r"^((?:\.\./)*(?:[a-z0-9\-]+/)*)([a-z0-9\-]+)\.html(#.*)?$", href)
    if not m:
        return href
    base, name, frag = m.group(1), m.group(2), m.group(3) or ""
    if name == "index":
        return (base or "./") + frag
    return base + name + frag


def page_url(key, folder=""):
    """full public address of a page (used for canonical links, the sitemap and structured data)"""
    path = (folder + "/" if folder else "") + ("" if key == "index" else (key if CLEAN else key + ".html"))
    if not path:
        return SITE_URL + "/"
    return SITE_URL + "/" + path


def trim(text, n=155):
    t = re.sub(r"\s+", " ", str(text or "")).strip()
    if len(t) <= n:
        return t
    cut = t[:n].rsplit(" ", 1)[0].rstrip(",;:.- ")
    return cut + "..."


def price_info(p):
    """'N150,000' / '$1,200' -> ('150000', 'NGN') for search engines; None when there is no clear number"""
    m = re.search(r"\d[\d,]*(?:\.\d+)?", p or "")
    if not m:
        return None
    cur = "NGN"
    for sym, code in (("\u20a6", "NGN"), ("N", "NGN"), ("$", "USD"), ("\u00a3", "GBP"), ("\u20ac", "EUR")):
        if sym in p:
            cur = code
            break
    return m.group(0).replace(",", ""), cur


def abs_img(rel, alpha=False):
    return SITE_URL + "/" + variants(rel, alpha)["large"]


# ---------- text pages ----------
def inline(t):
    t = e(t)
    t = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", t)
    return re.sub(r"\[([^\]]+)\]\((https?://[^)\s]+|mailto:[^)\s]+|[a-z0-9\-/.#]+)\)", r'<a class="link" href="\2">\1</a>', t)


def md(text):
    out = []
    for block in re.split(r"\n\s*\n", str(text or "").strip()):
        b = block.strip()
        if not b:
            continue
        lines = b.splitlines()
        if b.startswith("## "):
            out.append(f"<h2>{inline(b[3:].strip())}</h2>")
        elif all(l.strip().startswith("- ") for l in lines):
            out.append("<ul>" + "".join(f"<li>{inline(l.strip()[2:])}</li>" for l in lines) + "</ul>")
        else:
            out.append("<p>" + "<br>".join(inline(l) for l in lines) + "</p>")
    return "\n".join(out)


def lightbox():
    """the artwork pop-up and its data, the same in every layout"""
    wdata = json.dumps([{"slug": w["slug"], "title": w["title"], "size": w["size"], "medium": w["medium"], "year": w["year"], "status": w["status"],
                         "desc": w["desc"], "image": U(variants(w["image"])["large"]), "thumb": U(variants(w["image"])["src"]),
                         "price": w["price"], "buy_url": w["buy_url"], "page": cl("work-" + w["slug"] + ".html")} for w in C["works"]], ensure_ascii=False).replace("</", "<\\/")
    return f'''<script type="application/json" id="works-data">{wdata}</script>
<div class="lb" id="lb" data-wa="{S["whatsapp_digits"]}" data-name="{e(NAME)}" role="dialog" aria-modal="true" aria-label="Artwork detail" hidden>
  <button class="lb-x" id="lb-x" type="button" aria-label="Close"><i></i><i></i></button>
  <div class="lb-in">
    <div class="lb-art"><img id="lb-img" alt=""></div>
    <div class="lb-txt"><h2 id="lb-t"></h2><dl id="lb-m"></dl><div id="lb-d"></div><div id="lb-b"></div></div>
  </div>
  <div class="lb-nav"><button id="lb-p" type="button" aria-label="Previous work">{ARR_L}</button><button id="lb-n" type="button" aria-label="Next work">{ARR_R}</button></div>
</div>'''


KIT = f' data-kit="{e(S["kit_form_url"])}"' if S.get("kit_form_url") else ""
W3F = f' data-w3f="{e(S["web3forms_key"])}"' if S.get("web3forms_key") else ""


def page_shell(L, key, title, cls, body, header, footer, fonts, wrapped=False, extra=""):
    lkey, _, folder, _, default = next(x for x in LAYOUTS if x[0] == L)
    demo_attr = f' data-demo="{e(DEMO_API)}"' if DEMO_API else ""
    # where each layout's copy of this same page lives (so the picker can switch layout without losing your place)
    links = []
    for k2, label, f2, blurb, _d in LAYOUTS:
        if folder == f2:
            href = f"{key}.html"
        elif folder == "":
            href = f"{f2}/{key}.html"
        elif f2 == "":
            href = f"../{key}.html"
        else:
            href = f"../{f2}/{key}.html"
        links.append({"k": k2, "name": label, "blurb": blurb, "href": cl(href)})
    if key == "404":
        links = []
    boot = (f'<script>(function(){{try{{var v="",k="samuel-theme-{lkey}";try{{v=localStorage.getItem(k)||""}}catch(e){{}}'
            f'if(!v){{var m=(window.name||"").match(new RegExp(k+"=([a-z]*)"));v=m?m[1]:""}}'
            'var q=new URLSearchParams(location.search).get("theme");if(q)v=q;'
            f'if(!/^({THEMES})$/.test(v))v="{default}";'
            f'if(v!=="{NATIVE[lkey]}")document.documentElement.setAttribute("data-theme",v);'
            'else document.documentElement.removeAttribute("data-theme")}catch(e){}})()</script>')
    jsname = {"original": "original.js", "gallery": "gallery.js", "salon": "salon.js"}[lkey]
    inner = f'''{boot}
<div class="page {lkey} {cls}" data-layout="{lkey}" data-theme-default="{default}" data-layouts="{e(json.dumps(links))}"{demo_attr}>
{header}
<main id="main">
{body}
</main>
{footer}
</div>
{extra}
<noscript><style>.ph img{{opacity:1}}</style></noscript>
<script src="{PFX}common.js"></script>
<script src="{jsname}"></script>'''
    head_links = f'{fonts}<link rel="stylesheet" href="style.css"><link rel="stylesheet" href="{PFX}picker.css">'
    if CLEAN:
        inner = re.sub(r'href="((?:\.\./)*(?:[a-z0-9\-]+/)*[a-z0-9\-]+\.html(?:#[^"]*)?)"', lambda m: 'href="' + cl(m.group(1)) + '"', inner)
    if wrapped:
        return f"<title>{e(title)}</title>\n{head_links}\n{inner}\n"
    sd = SEO.get(key) or {"desc": f"{NAME}, visual artist. Fire-on-canvas portraits in the pyrofusion technique.", "image": None, "type": "website", "ld": []}
    desc = sd["desc"]
    canon = page_url(key if key != "404" else "index")
    robots = '<meta name="robots" content="noindex,follow">' if (folder or key == "404") else ""      # the extra layouts are for choosing only
    og_img = abs_img(sd["image"], sd.get("alpha", False)) if sd.get("image") else ""
    og = (f'<meta property="og:site_name" content="{e(NAME)}"><meta property="og:type" content="{sd["type"]}">'
          f'<meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{e(canon)}">'
          f'<meta property="og:locale" content="en_NG">'
          + (f'<meta property="og:image" content="{e(og_img)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="{e(og_img)}">' if og_img else '<meta name="twitter:card" content="summary">')
          + f'<meta name="twitter:title" content="{e(title)}"><meta name="twitter:description" content="{e(desc)}">')
    ld = ""
    if sd["ld"]:
        ld = '<script type="application/ld+json">' + json.dumps({"@context": "https://schema.org", "@graph": sd["ld"]}, ensure_ascii=False).replace("</", "<\\/") + "</script>"
    icon = f'<link rel="icon" type="image/png" href="{PFX}img/logo.png"><link rel="apple-touch-icon" href="{PFX}img/logo.png">'
    return (f'<!doctype html>\n<html lang="en"><head><meta charset="utf-8">'
            f'<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
            f'<title>{e(title)}</title><meta name="description" content="{e(desc)}"><link rel="canonical" href="{e(canon)}">{robots}'
            f'<meta name="theme-color" content="#15110e">{icon}{og}{ld}{head_links}</head><body>\n{inner}\n</body></html>\n')


# =====================================================================================================
#  SEO data for every page, and the page of a single artwork
# =====================================================================================================
def md_text(text):
    return re.sub(r"[#*\[\]()>-]+", " ", re.sub(r"\(https?://[^)]*\)", "", str(text or "")))


def person_ld(desc=""):
    same = [f"https://www.instagram.com/{S['instagram']}"]
    for u in (S.get("facebook_url"), S.get("tiktok_url")):
        if u:
            same.append(u)
    d = {"@type": "Person", "@id": SITE_URL + "/#artist", "name": NAME, "alternateName": S["nickname"], "jobTitle": "Visual artist",
         "url": SITE_URL + "/", "image": abs_img("img/portrait.png", True), "nationality": "Nigerian", "sameAs": same}
    if desc:
        d["description"] = desc
    return d


def crumbs(items):
    return {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": u} for i, (n, u) in enumerate(items)]}


def artwork_ld(w):
    d = {"@type": "VisualArtwork", "@id": page_url("work-" + w["slug"]) + "#work", "name": w["title"], "url": page_url("work-" + w["slug"]),
         "image": abs_img(w["image"]), "creator": {"@id": SITE_URL + "/#artist"}, "artform": "Painting"}
    if w["medium"]:
        d["artMedium"] = w["medium"]
    if w["year"]:
        d["dateCreated"] = w["year"]
    if w["size"]:
        d["size"] = w["size"]
    if w["desc"]:
        d["description"] = trim(" ".join(w["desc"]), 300)
    pi = price_info(w["price"])
    if pi:
        d["@type"] = ["VisualArtwork", "Product"]
        d["sku"] = w["slug"]
        d["offers"] = {"@type": "Offer", "price": pi[0], "priceCurrency": pi[1], "url": d["url"],
                       "availability": "https://schema.org/SoldOut" if w["status"] == "sold" else "https://schema.org/InStock"}
    return d


def build_seo():
    P = {}
    hero0 = f'img/{C["hero"][0]["img"]}.jpg' if C["hero"] else None
    P["index"] = dict(title=f"{NAME} ({S['nickname']}) | Fire-on-canvas artist, Nigeria", image=hero0, type="website",
                      desc=f"{NAME}, visual artist from Nigeria. Fire and acrylic paintings in the pyrofusion technique. See available works, commissions and collections.",
                      ld=[{"@type": "WebSite", "name": NAME, "url": SITE_URL + "/"}, person_ld(trim(C["bio"][0], 300) if C.get("bio") else "")])
    P["artist"] = dict(title=f"About {NAME} | Biography and artist statement", image="img/portrait.png", alpha=True, type="profile",
                       desc=trim(C["bio"][0]) if C.get("bio") else NAME,
                       ld=[person_ld(trim(" ".join(C.get("bio", [])[:2]), 400))])
    items = [{"@type": "ListItem", "position": i + 1, "url": page_url("work-" + w["slug"]), "name": w["title"]} for i, w in enumerate(C["works"])]
    P["works"] = dict(title=f"Works | Paintings by {NAME}", image=C["works"][0]["image"] if C["works"] else hero0, type="website",
                      desc=f"{len(C['works'])} paintings by {NAME}, fire and acrylics on canvas. See what is available and what has sold, and ask how to buy or commission.",
                      ld=[{"@type": "CollectionPage", "name": f"Works by {NAME}", "url": page_url("works"), "mainEntity": {"@type": "ItemList", "itemListElement": items}}])
    P["contact"] = dict(title=f"Contact and commissions | {NAME}", image=hero0, type="website",
                        desc=f"Ask {NAME} about a painting, a commission or a collection. Message by form, email or WhatsApp.",
                        ld=[{"@type": "ContactPage", "name": f"Contact {NAME}", "url": page_url("contact")}])
    P["cv"] = dict(title=f"CV | Commissions and collections | {NAME}", image=hero0, type="website",
                   desc=trim("; ".join(r[1] for sec in C["cv"]["sections"][:1] for r in sec["rows"][:3]) or f"Commissions, exhibitions and collections of {NAME}."),
                   ld=[])
    P["subscribe"] = dict(title=f"Newsletter | {NAME}", image=hero0, type="website",
                          desc=f"Get new works and events from {NAME} by email. Updates only when there is something new.", ld=[])
    for p in EXTRA:
        pic = str(p.get("image") or "").lstrip("/")
        P[p["slug"]] = dict(title=f'{p["title"]} | {NAME}', image=pic or hero0, type="website",
                            desc=trim(p.get("description") or md_text(p.get("body")) or p["title"]), ld=[])
    for w in C["works"]:
        t = f'{w["title"]}, {w["year"]}' if w["year"] else w["title"]
        d = trim(" ".join(w["desc"])) or trim(", ".join(x for x in (w["medium"], w["size"], w["year"]) if x) + f". Painting by {NAME}.")
        P["work-" + w["slug"]] = dict(title=f"{t} | {NAME}", image=w["image"], type="website", desc=d,
                                      ld=[artwork_ld(w), crumbs([("Home", page_url("index")), ("Works", page_url("works")), (w["title"], page_url("work-" + w["slug"]))])])
    return P


SEO = build_seo()


def wa_link(text):
    return f'https://wa.me/{S["whatsapp_digits"]}?text=' + re.sub(r"[^A-Za-z0-9_.~-]", lambda m: "".join("%%%02X" % x for x in m.group(0).encode()), text)


def work_page_body(w, kind):
    """one artwork on its own page (so search engines and shared links can reach it). kind 'ph' = Gallery/Salon pictures, 'img' = Original"""
    n = len(C["works"])
    i = C["works"].index(w)
    others = [C["works"][(i + k) % n] for k in range(1, min(5, n))]
    alt = w["title"] + (", " + w["medium"] if w["medium"] else "")
    pic = img(w["image"], alt, "(min-width:900px) 52vw, 92vw", high=True)
    rows = [("Size", w["size"]), ("Medium", w["medium"]), ("Year", w["year"])]
    dl = "".join(f"<dt>{k}</dt><dd>{e(v)}</dd>" for k, v in rows if v)
    if w["status"] == "sold":
        dl += '<dt>Status</dt><dd class="s">Sold</dd>'
    elif w["status"] == "wip":
        dl += "<dt>Status</dt><dd>Work in progress</dd>"
    if w["status"] != "sold" and w["price"]:
        dl += f'<dt>Price</dt><dd>{e(w["price"])}</dd>'
    paras = "".join(f"<p>{e(p)}</p>" for p in w["desc"])
    ask = wa_link(f"Hello {NAME}, I am interested in \u201c{w['title']}\u201d.")
    if w["status"] == "sold":
        buy = f'<p class="wp-note">This work has been sold. Ask about a similar piece or a commission.</p><a class="buy" id="wp-buy" href="{ask}" target="_blank" rel="noopener">Ask on WhatsApp</a>'
    elif w["buy_url"]:
        buy = f'<a class="buy" id="wp-buy" href="{e(w["buy_url"])}" target="_blank" rel="noopener">Buy this work</a>'
    elif w["price"] and DEMO_API:
        buy = '<a class="buy" id="wp-buy" href="#">Buy this work</a>'
    else:
        buy = f'<a class="buy" id="wp-buy" href="{ask}" target="_blank" rel="noopener">{"Enquire to buy" if w["price"] else "Enquire about this work"}</a>'
    cards = ""
    for r in others:
        href = cl("work-" + r["slug"] + ".html")
        if kind == "ph":
            cards += f'<a class="wc" href="{href}">{ph(r["image"], r["title"], "(min-width:900px) 22vw, 46vw")}<span class="cap"><b>{e(r["title"])}</b><i>{e(r["year"])}</i></span></a>'
        else:
            cards += f'<a class="wc" href="{href}">{img(r["image"], r["title"], "(min-width:900px) 22vw, 46vw")}<span>{e(r["title"])}{", " + e(r["year"]) if r["year"] else ""}</span></a>'
    return f'''<article class="wp">
  <nav class="wp-back" aria-label="Breadcrumb"><a class="link" href="{cl("works.html")}">All works</a></nav>
  <div class="lb-in">
    <div class="lb-art">{pic}</div>
    <div class="lb-txt"><h1>{e(w["title"])}</h1><dl id="lb-m">{dl}</dl><div id="lb-d">{paras}</div><div id="lb-b">{buy}</div></div>
  </div>
  <section class="wp-more" aria-label="More works"><h2>More works</h2><div class="wp-grid">{cards}</div></section>
</article>'''


def work_page_extra(w):
    one = {"slug": w["slug"], "title": w["title"], "price": w["price"], "buy_url": w["buy_url"], "status": w["status"]}
    return f'<script type="application/json" id="work-one">{json.dumps(one, ensure_ascii=False).replace("</", "<" + chr(92) + "/")}</script>'


# =====================================================================================================
#  GALLERY (and the parts Salon shares with it)
# =====================================================================================================
def gallery_header(page):
    links = [("index", "Home"), ("artist", "Artist"), ("works", "Works"), ("contact", "Contact"), ("cv", "CV")]
    links += [(p["slug"], p["title"]) for p in MENU_PAGES] + [("subscribe", "Subscribe")]
    ml = "".join(f'<a href="{k}.html"{cur(page, k)}><span>{e(t)}</span></a>' for k, t in links)
    return f'''<header class="hdr">
  <a class="brand" href="index.html" aria-label="{e(NAME)}, home"><img class="logo" src="{U("img/logo.png")}" width="30" height="30" alt=""><span>{e(NAME)}</span></a>
  <button class="mbtn" type="button" aria-label="Menu" aria-expanded="false" aria-controls="menu"><i></i><i></i></button>
</header>
<div class="menu" id="menu" role="dialog" aria-modal="true" aria-label="Menu">
  <nav class="mlinks" aria-label="Main">{ml}</nav>
  <div class="maside">
    <p>Email<br><a class="link" href="mailto:{S["email"]}">{S["email"]}</a></p>
    <p>WhatsApp<br><a class="link" href="https://wa.me/{S["whatsapp_digits"]}" target="_blank" rel="noopener">{S["whatsapp_display"]}</a></p>
    <div class="soc">{SOCIAL}</div>
  </div>
</div>'''


def gallery_footer():
    return f'''<footer class="ftr">
  <div class="ftr-in">
    <p class="ftr-h">Ask about a work or a commission</p>
    <a class="ftr-m" href="mailto:{S["email"]}">{S["email"]}</a>
    <div class="ftr-r"><span>{e(NAME)}, 2026</span><span class="soc">{SOCIAL}</span></div>
  </div>
</footer>'''


NEWS = '''<section class="news" aria-labelledby="nl">
  <div class="news-in">
    <h2 id="nl" data-split>Get new works and events by email</h2>
    <p class="sub" data-fade>Updates only when there is something new. No spam.</p>
    <form data-form data-kind="subscribe"@@KIT@@ novalidate>
      <input id="n-first" name="first" placeholder="First name" aria-label="First name" autocomplete="given-name" required>
      <input id="n-last" name="last" placeholder="Last name" aria-label="Last name" autocomplete="family-name">
      <input id="n-email" class="em" name="email" type="email" placeholder="Email address" aria-label="Email address" autocomplete="email" required>
      <button class="btn" type="submit">Subscribe</button>
    </form>
    <p class="fmsg" role="status"></p>
  </div>
</section>'''


def gallery_pages():
    """artist, works, contact, CV, subscribe and CMS pages in the Gallery style. Salon uses the same markup with its own look."""
    P = {}
    bio = "".join('<p{} data-fade>{}</p>'.format(' class="lead"' if i == 0 else "", e(t)) for i, t in enumerate(C["bio"]))
    stm = "".join(f'<p data-fade>{e(t)}</p>' for t in C.get("artist_statement", []))
    P["artist"] = f'''<div class="ab">
  <figure class="port" data-dir="l">{ph("img/portrait.png", "Portrait of " + NAME, "(min-width:900px) 40vw, 80vw", True, True)}<figcaption>{e(NAME)} ({e(S["nickname"])})</figcaption></figure>
  <div class="abt"><h1 data-split>Biography</h1>{bio}<h2 data-split>Artist statement</h2>{stm}</div>
</div>'''

    cards = ""
    for i, w in enumerate(C["works"]):
        extra = " data-extra" if i >= 26 else ""
        cap = e(w.get("short") or w["title"])
        st = "sold" if w["status"] == "sold" else ("wip" if w["status"] == "wip" else "available")
        tag = '<em class="sold">Sold</em>' if st == "sold" else ('<em class="wip">In progress</em>' if st == "wip" else "")
        alt = e(w["title"] + (", " + w["medium"] if w["medium"] else ""))
        search = e(" ".join([w["title"], w["medium"], w["year"], w["status"]]).lower())
        cards += (f'<a class="work" href="work-{w["slug"]}.html" data-i="{i}" data-s="{search}" data-st="{st}" data-dir="{DIRS[i % 4]}"{extra}>'
                  f'{ph(w["image"], alt, "(min-width:1100px) 30vw, 46vw")}<span class="cap"><b>{cap}</b><i>{e(w["year"])}</i></span>{tag}</a>\n')
    P["works"] = f'''<section class="wk">
  <div class="wk-top"><h1 data-split>Works</h1><p class="wk-n">{len(C["works"])} works</p></div>
  <div class="wk-tools">
    <div class="chips" role="group" aria-label="Filter works">
      <button type="button" data-f="" aria-pressed="true">All</button><button type="button" data-f="available" aria-pressed="false">Available</button><button type="button" data-f="sold" aria-pressed="false">Sold</button>
    </div>
    <label class="search"><input id="q" type="search" placeholder="Search works" aria-label="Search works"></label>
  </div>
  <div class="wgrid">
{cards}  </div>
  <p class="empty" id="none" hidden>No works match. Try a different word or filter.</p>
  <div class="more"><button type="button" id="more">Show all works</button></div>
</section>'''

    P["contact"] = f'''<section class="enq">
  <div class="enc">
    <h1 data-split>Contact</h1>
    <p class="lead" data-fade>Ask about a work, a commission or a collection. Samuel replies personally.</p>
    <p data-fade>Email<br><a class="link" href="mailto:{S["email"]}">{S["email"]}</a></p>
    <p data-fade>WhatsApp<br><a class="link" href="https://wa.me/{S["whatsapp_digits"]}" target="_blank" rel="noopener">{S["whatsapp_display"]}</a></p>
  </div>
  <div class="enf">
    <form data-form data-kind="contact"{W3F} data-subject="New enquiry from the website" novalidate>
      <div class="row">
        <div class="fld"><label for="c-first">First name</label><input id="c-first" name="first" autocomplete="given-name" required></div>
        <div class="fld"><label for="c-last">Last name</label><input id="c-last" name="last" autocomplete="family-name" required></div>
      </div>
      <div class="fld"><label for="c-email">Email</label><input id="c-email" name="email" type="email" autocomplete="email" required></div>
      <div class="fld"><label for="c-msg">Message</label><textarea id="c-msg" name="message" rows="5" required></textarea></div>
      <button class="btn" type="submit">Send message</button>
    </form>
    <p class="fmsg" role="status"></p>
  </div>
</section>'''

    cvsec = ""
    for sec in C["cv"]["sections"]:
        rows = "".join(f"<li>{e(r[1])}</li>" for r in sec["rows"])
        cvsec += f'  <section class="cvs"><h2 data-split>{e(sec["h"])}</h2><ul data-fade>{rows}</ul></section>\n'
    cvcards = "".join(f'<figure class="sc" data-dir="{DIRS[i % 4]}">{ph("img/" + s["img"] + ".jpg", s["alt"], "(min-width:900px) 30vw, 70vw")}<figcaption class="cap"><b>{e(s["alt"])}</b></figcaption></figure>\n'
                      for i, s in enumerate(C["cv"]["slides"]))
    P["cv"] = f'''<div class="cv">
  <h1 data-split>CV</h1>
  <div class="strip cvstrip" data-strip tabindex="0" aria-label="Commission photos">
{cvcards}  </div>
  <div class="sctl"><button type="button" data-prev aria-label="Scroll back">{ARR_L}</button><button type="button" data-next aria-label="Scroll forward">{ARR_R}</button></div>
{cvsec}</div>'''

    P["subscribe"] = '<h1 class="sr">Newsletter signup</h1>' + NEWS.replace('<section class="news"', '<section class="news news-pg"')
    for w in C["works"]:
        P["work-" + w["slug"]] = work_page_body(w, "ph")
    for p in EXTRA:
        pic = str(p.get("image") or "").lstrip("/")
        fig = f'<figure class="txf" data-dir="u">{ph(pic, "", "(min-width:900px) 760px, 92vw")}</figure>' if pic else ""
        P[p["slug"]] = f'<article class="tx"><h1 data-split>{e(p["title"])}</h1>{fig}{md(p.get("body"))}</article>'
    return P


def gallery_home():
    slides = ""
    for i, h in enumerate(C["hero"]):
        w = BY_SLUG.get(h["img"])
        title = w["title"] if w else h["alt"]
        sub = meta(w) if w else ""
        rel = f'img/{h["img"]}.jpg'
        pos = f' style="object-position:{e(h["pos"])}"'
        sz = "(min-width:900px) 46vw, 92vw"
        glow = img(rel, "", sz, attrs=pos + ' class="g" aria-hidden="true"')
        main = img(rel, h["alt"], sz, high=(i == 0), attrs=pos + ' class="m"')
        slides += (f'    <div class="hs{" on" if i == 0 else ""}" data-t="{e(title)}" data-m="{e(sub)}" data-h="{e(cl("work-" + w["slug"] + ".html") if w else cl("works.html"))}">'
                   f'{glow}{main}</div>\n')
    f0 = BY_SLUG.get(C["hero"][0]["img"]) if C["hero"] else None
    cap_t = f0["title"] if f0 else ""
    cap_m = meta(f0) if f0 else ""
    cap_l = f'work-{f0["slug"]}.html' if f0 else "works.html"

    cards = ""
    for i, w in enumerate(C["works"][:8]):
        cards += (f'<a class="sc" href="work-{w["slug"]}.html" data-dir="{DIRS[i % 4]}">'
                  f'{ph(w["image"], w["title"], "(min-width:900px) 24vw, 60vw")}'
                  f'<span class="cap"><b>{e(w["title"])}</b><i>{e(w["year"])}</i></span></a>\n')

    name_lines = "".join(f'<span class="ln"><span>{e(p)}</span></span>' for p in NAME.split(" ", 1))
    facts = "".join(f"<li>{e(t)}</li>" for t in C["notices"])
    return f'''<section class="hero" aria-roledescription="carousel" aria-label="Featured works">
  <div class="hcopy">
    <h1 class="hname" aria-label="{e(NAME)}">{name_lines}</h1>
    <p class="hrole">{e(S["role"])}. Fire and acrylics on canvas.</p>
    <div class="hcap" aria-live="polite">
      <p class="ht"><span id="h-t">{e(cap_t)}</span></p>
      <p class="hm"><span id="h-m">{e(cap_m)}</span></p>
      <a class="link" id="h-l" href="{e(cap_l)}">View this work</a>
    </div>
    <div class="hctl">
      <button type="button" class="ha p" aria-label="Previous work">{ARR_L}</button>
      <span class="hn"><b id="h-i">1</b> of {len(C["hero"])}</span>
      <button type="button" class="ha n" aria-label="Next work">{ARR_R}</button>
      <i class="hbar" aria-hidden="true"></i>
    </div>
  </div>
  <div class="hart"><div class="hframe">
{slides}  </div></div>
</section>
<section class="say" id="intro">
  <p class="big" data-fade>{e(C["statement"])}</p>
  <div class="say-r"><ul class="facts" data-fade>{facts}</ul><a class="link" href="artist.html">Read the biography</a></div>
</section>
<section class="latest" aria-labelledby="lt">
  <div class="sh"><h2 id="lt" data-split>Latest works</h2><a class="link" href="works.html">See all works</a></div>
  <div class="strip" data-strip tabindex="0" aria-label="Latest works">
{cards}  </div>
  <div class="sctl"><button type="button" data-prev aria-label="Scroll back">{ARR_L}</button><button type="button" data-next aria-label="Scroll forward">{ARR_R}</button></div>
</section>
{NEWS}'''


def titles(key):
    return SEO[key]["title"]


def extra_for(key):
    if key == "works":
        return lightbox()
    if key.startswith("work-"):
        return work_page_extra(BY_SLUG[key[5:]])
    return ""


def gen_gallery():
    P = gallery_pages()
    P["index"] = gallery_home()
    out = {}
    for key in ALL_KEYS:
        extra = extra_for(key)
        out[key] = (key, titles(key), "home" if key == "index" else "", P[key], gallery_header(key), gallery_footer(), FONTS_NEW, extra)
    return out


# =====================================================================================================
#  SALON: a side menu, big paintings one after another, a quiet contact sheet for the works
# =====================================================================================================
def salon_header(page):
    links = [("index", "Home"), ("artist", "Artist"), ("works", "Works"), ("contact", "Contact"), ("cv", "CV")]
    links += [(p["slug"], p["title"]) for p in MENU_PAGES] + [("subscribe", "Subscribe")]
    nav = "".join(f'<a href="{k}.html"{cur(page, k)}><span class="nn">{i + 1:02d}</span>{e(t)}</a>' for i, (k, t) in enumerate(links))
    return f'''<header class="stop">
  <a class="brand" href="index.html" aria-label="{e(NAME)}, home"><img class="logo" src="{U("img/logo.png")}" width="30" height="30" alt=""><span>{e(NAME)}</span></a>
  <button class="mbtn" type="button" aria-label="Menu" aria-expanded="false" aria-controls="side"><i></i><i></i><i></i></button>
</header>
<div class="sscrim" aria-hidden="true"></div>
<aside class="side" id="side" aria-label="Site">
  <a class="sbrand" href="index.html" aria-label="{e(NAME)}, home"><img class="logo" src="{U("img/logo.png")}" width="46" height="46" alt=""><span>{e(NAME)}</span></a>
  <p class="srole">{e(S["role"])}</p>
  <nav class="snav" aria-label="Main">{nav}</nav>
  <div class="sfoot">
    <a class="link" href="mailto:{S["email"]}">{S["email"]}</a>
    <div class="soc">{SOCIAL}</div>
  </div>
</aside>'''


def salon_footer():
    return f'''<footer class="ftr">
  <div class="ftr-in">
    <p class="ftr-h">Ask about a work or a commission</p>
    <a class="ftr-m" href="mailto:{S["email"]}">{S["email"]}</a>
    <div class="ftr-r"><span>{e(NAME)}, 2026</span><span class="soc">{SOCIAL}</span></div>
  </div>
</footer>'''


def salon_home():
    figs = ""
    for i, h in enumerate(C["hero"]):
        w = BY_SLUG.get(h["img"])
        title = w["title"] if w else h["alt"]
        sub = meta(w) if w else ""
        rel = f'img/{h["img"]}.jpg'
        link = f'work-{w["slug"]}.html' if w else "works.html"
        figs += (f'<figure class="fig" data-dir="{DIRS[i % 4]}"><a class="fa" href="{link}" aria-label="{e(title)}">'
                 f'{ph(rel, h["alt"], "(min-width:900px) 52vw, 92vw", high=(i == 0))}</a>'
                 f'<figcaption class="fc" data-fade><span class="fn">{i + 1:02d}</span><h2>{e(title)}</h2>'
                 f'<p class="fm">{e(sub)}</p><a class="link" href="{link}">View this work</a></figcaption></figure>\n')
    cards = ""
    for i, w in enumerate(C["works"][:8]):
        cards += (f'<a class="sq" href="work-{w["slug"]}.html" data-dir="{DIRS[i % 4]}">'
                  f'{ph(w["image"], w["title"], "(min-width:900px) 18vw, 44vw")}'
                  f'<span class="cap"><b>{e(w["title"])}</b><i>{e(w["year"])}</i></span></a>\n')
    facts = "".join(f"<li>{e(t)}</li>" for t in C["notices"])
    return f'''<h1 class="sr">{e(NAME)}, visual artist</h1>
<section class="figs" aria-label="Featured works">
{figs}</section>
<section class="say" id="intro">
  <p class="big" data-fade>{e(C["statement"])}</p>
  <div class="say-r"><ul class="facts" data-fade>{facts}</ul><a class="link" href="artist.html">Read the biography</a></div>
</section>
<section class="more-w" aria-labelledby="lt">
  <div class="sh"><h2 id="lt" data-split>More works</h2><a class="link" href="works.html">See all works</a></div>
  <div class="sgrid">
{cards}  </div>
</section>
{NEWS}'''


def gen_salon():
    P = gallery_pages()
    P["index"] = salon_home()
    out = {}
    for key in ALL_KEYS:
        extra = extra_for(key)
        out[key] = (key, titles(key), "home" if key == "index" else "", P[key], salon_header(key), salon_footer(), FONTS_SALON, extra)
    return out


# =====================================================================================================
#  ORIGINAL: the first design, with the top menu bar and the full-screen slideshow
# =====================================================================================================
def original_header(page):
    extra_d = "".join(f'<a href="{p["slug"]}.html"{cur(page, p["slug"])}>{e(p["title"])}</a>' for p in MENU_PAGES)
    extra_m = "".join(f'<li><a href="{p["slug"]}.html">{e(p["title"])}</a></li>' for p in MENU_PAGES)
    logo = f'<img class="logo" src="{U("img/logo.png")}" width="40" height="40" alt="">'
    return f'''<header class="hdr">
  <a class="brand" href="index.html" aria-label="{e(NAME)}, home">{logo}<span class="wm">{e(S["wordmark"])}</span></a>
  <nav class="dnav" aria-label="Main">
    <a href="index.html"{cur(page, "index")}>Home</a>
    <a href="artist.html"{cur(page, "artist")}>Artist</a>
    <div class="dd"><a href="works.html"{cur(page, "works")}>Works</a><div class="ddm"><a href="works.html">All Works</a><a href="contact.html">Contact</a></div></div>
    <a href="contact.html"{cur(page, "contact")}>Contact</a>
    <a href="cv.html"{cur(page, "cv")}>CV</a>
    {extra_d}
    <a href="subscribe.html"{cur(page, "subscribe")}>Subscribe</a>
    <span class="soc">{SOCIAL_M}</span>
  </nav>
  <button class="burger" type="button" aria-label="Open menu"><i></i><i></i><i></i></button>
</header>
<div class="menu" role="dialog" aria-modal="true" aria-label="Menu">
  <div class="mtop"><a class="brand" href="index.html">{logo}<span class="wm">{e(S["wordmark"])}</span></a>
    <button class="x" type="button" aria-label="Close menu"><i></i><i></i><i></i></button></div>
  <ul class="m-list m-main">
    <li><a href="index.html">Home</a></li><li><a href="artist.html">Artist</a></li>
    <li><button type="button" data-sub>Works {CHEV_R}</button></li>
    <li><a href="contact.html">Contact</a></li><li><a href="cv.html">CV</a></li>{extra_m}<li><a href="subscribe.html">Subscribe</a></li>
  </ul>
  <ul class="m-list m-sub">
    <li><button type="button" class="back">{CHEV_L} Back</button></li>
    <li><a href="works.html">All Works</a></li><li><a href="contact.html">Contact</a></li>
  </ul>
  <div class="m-soc soc">{SOCIAL_M}</div>
</div>'''


def original_footer():
    return f'''<footer class="ftr"><div class="soc">{SOCIAL_M}</div><p>2026 &copy;{e(NAME)}</p></footer>
<button class="totop" type="button" aria-label="Back to top"><svg viewBox="0 0 14 8"><path d="M1 7l6-6 6 6"/></svg>TOP</button>'''


ORIG_NEWS = '''<section class="news" aria-labelledby="nl">
  <h2 id="nl">Newsletter Signup</h2>
  <p class="sub">Sign up to receive the latest updates on new artworks and events</p>
  <form data-form data-kind="subscribe"@@KIT@@ novalidate>
    <input id="n-first" name="first" placeholder="First Name" aria-label="First name" autocomplete="given-name" required>
    <input id="n-last" name="last" placeholder="Last Name" aria-label="Last name" autocomplete="family-name">
    <input id="n-email" class="em" name="email" type="email" placeholder="Email Address" aria-label="Email address" autocomplete="email" required>
    <button class="btn" type="submit">Sign Up</button>
  </form>
  <p class="fmsg" role="status"></p>
  <p class="priv">We respect your privacy.</p>
</section>'''
NEWS = NEWS.replace('@@KIT@@', KIT)
ORIG_NEWS = ORIG_NEWS.replace('@@KIT@@', KIT)
ORIG_NEWS_BTN = '<div class="cta"><a class="btn" href="subscribe.html">Newsletter Signup</a></div>'


def gen_original():
    P = {}
    wave = '<svg viewBox="0 0 34 10" aria-hidden="true"><path d="M1 5q4-6 8 0t8 0 8 0 8 0"/></svg>'
    mq = "".join(f"<span>{e(n)}{wave}{wave}</span>" for n in C["notices"] * 2) if C["notices"] else ""
    mq_html = f'<div class="mq" aria-label="Current notices"><div class="mqt">{mq}</div></div>' if mq else ""
    slides = ""
    for i, h in enumerate(C["hero"]):
        im = img(f'img/{h["img"]}.jpg', h["alt"], "100vw", high=(i == 0), attrs=f' style="object-position:{e(h["pos"])}"')
        slides += f'  <div class="hslide{" on" if i == 0 else ""}">{im}</div>\n'
    P["index"] = f'''<section class="hero" aria-roledescription="carousel" aria-label="Featured works">
{slides}  <button class="sa p" type="button" aria-label="Previous slide">{CHEV_L}</button>
  <button class="sa n" type="button" aria-label="Next slide">{CHEV_R}</button>
  {mq_html}
  <a class="down" href="#intro" aria-label="Scroll down"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12l7 7 7-7"/></svg></a>
</section>
<section class="intro" id="intro">
  <div class="who"><h1>{e(NAME)}</h1><span class="role">{e(S["role"])}</span></div>
  <div><p>{e(C["statement"])}</p>
  <a class="link" href="artist.html">Read full biography</a></div>
</section>
{ORIG_NEWS}'''

    bio = "".join(f"<p>{e(t)}</p>" for t in C["bio"])
    stm = "".join(f"<p>{e(t)}</p>" for t in C.get("artist_statement", []))
    P["artist"] = f'''<h1 class="sr">About {e(NAME)}</h1><div class="ab">
  <figure class="rnd port">{img("img/portrait.png", "Portrait of " + NAME, "(min-width:700px) 380px, 80vw", True, True)}<figcaption>{e(NAME)} ({e(S["nickname"])})</figcaption></figure>
  <div><h2>Biography</h2>{bio}<h2 class="stm">Artist Statement</h2>{stm}</div>
</div>
{ORIG_NEWS_BTN}'''

    cards = ""
    for i, w in enumerate(C["works"]):
        extra = " data-extra" if i >= 26 else ""
        cap = e(w.get("short") or w["title"])
        if w["year"]:
            cap += f", {e(w['year'])}"
        tag = '<em class="sold">Sold</em>' if w["status"] == "sold" else ""
        alt = w["title"] + (", " + w["medium"] if w["medium"] else "")
        search = e(" ".join([w["title"], w["medium"], w["year"], w["status"]]).lower())
        cards += (f'<a class="work" href="work-{w["slug"]}.html" data-i="{i}" data-s="{search}"{extra}>'
                  f'{img(w["image"], alt, "(min-width:1000px) 30vw, 46vw")}<span>{cap}</span>{tag}</a>\n')
    P["works"] = f'''<section class="wk">
  <div class="wk-top"><h1>Works</h1>
    <label class="search"><svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg><input id="q" type="search" placeholder="Search" aria-label="Search works"></label></div>
  <div class="wgrid">
{cards}  </div>
  <p class="empty" id="none" hidden>No works match your search.</p>
  <div class="more"><button type="button" id="more">More Works</button></div>
</section>
{ORIG_NEWS_BTN}
'''

    wa = S["whatsapp_digits"]
    P["contact"] = f'''<section class="enq">
  <h1>For Enquiry</h1>
  <form data-form data-kind="contact"{W3F} data-subject="New enquiry from the website" novalidate>
    <span class="lbl">Name</span>
    <div class="row">
      <div><label for="c-first">First Name<span class="req">(required)</span></label><input id="c-first" name="first" autocomplete="given-name" required></div>
      <div><label for="c-last">Last Name<span class="req">(required)</span></label><input id="c-last" name="last" autocomplete="family-name" required></div>
    </div>
    <div class="fld"><label for="c-email">Email<span class="req">(required)</span></label><input id="c-email" name="email" type="email" autocomplete="email" required></div>
    <div class="fld"><label for="c-msg">Message<span class="req">(required)</span></label><textarea id="c-msg" name="message" required></textarea></div>
    <button class="btn" type="submit">Submit</button>
  </form>
  <p class="fmsg" role="status" style="text-align:center"></p>
  <div class="clines"><p>Email: <a class="link" href="mailto:{S["email"]}">{S["email"]}</a></p>
  <p>WhatsApp: <a class="link" href="https://wa.me/{wa}" target="_blank" rel="noopener">{S["whatsapp_display"]}</a></p></div>
  <hr>
</section>
{ORIG_NEWS}'''

    cvsec = ""
    for sec in C["cv"]["sections"]:
        rows = "".join(f"<li>{e(r[1])}</li>" for r in sec["rows"])
        cvsec += f'  <section class="cvs"><h2>{e(sec["h"])}</h2><ul>{rows}</ul></section>\n'
    cvslides = "".join(f'    <div class="s{" on" if i == 0 else ""}">{img("img/" + s["img"] + ".jpg", s["alt"], "(min-width:1000px) 1000px, 100vw")}</div>\n'
                       for i, s in enumerate(C["cv"]["slides"]))
    P["cv"] = f'''<h1 class="sr">CV</h1><div class="cv">
  <div class="show" aria-roledescription="carousel" aria-label="Commission photos">
{cvslides}  </div>
  <div class="arr"><button type="button" data-prev aria-label="Previous image">{ARR_L}</button><button type="button" data-next aria-label="Next image">{ARR_R}</button></div>
{cvsec}</div>'''

    P["subscribe"] = '<h1 class="sr">Newsletter signup</h1>' + ORIG_NEWS.replace('<section class="news"', '<section class="news" style="margin-top:clamp(40px,8vw,80px)"')
    for w in C["works"]:
        P["work-" + w["slug"]] = work_page_body(w, "img")
    for p in EXTRA:
        pic = str(p.get("image") or "").lstrip("/")
        fig = f'<figure class="txf">{img(pic, "", "(min-width:900px) 760px, 92vw")}</figure>' if pic else ""
        P[p["slug"]] = f'<article class="tx"><h1>{e(p["title"])}</h1>{fig}{md(p.get("body"))}</article>'

    out = {}
    for key in ALL_KEYS:
        extra = extra_for(key)
        out[key] = (key, titles(key), "home" if key == "index" else "", P[key], original_header(key), original_footer(), FONTS_OLD, extra)
    return out


# =====================================================================================================
#  write everything
# =====================================================================================================
GEN = {"original": gen_original, "gallery": gen_gallery, "salon": gen_salon}
wrapped_index = ""
count = 0
for lkey, label, folder, blurb, default in LAYOUTS:
    PFX = "../" if folder else ""
    outdir = os.path.join(SITE, folder) if folder else SITE
    os.makedirs(outdir, exist_ok=True)
    pages = GEN[lkey]()
    for key, (k, title, cls, body, header, footer, fonts, extra) in pages.items():
        open(os.path.join(outdir, key + ".html"), "w", encoding="utf-8").write(
            page_shell(lkey, key, title, cls, body, header, footer, fonts, extra=extra))
        count += 1
        if lkey == "gallery" and key == "index":
            wrapped_index = page_shell(lkey, key, title, cls, body, header, footer, fonts, wrapped=True, extra=extra)
    css = {"original": "original.css", "gallery": "style.css", "salon": "salon.css"}[lkey]
    js = {"original": "original.js", "gallery": "gallery.js", "salon": "salon.js"}[lkey]
    css_text = open(os.path.join(SRC, css), encoding="utf-8").read()
    if lkey == "salon":      # Salon = the shared base stylesheet + its own layer on top
        css_text = open(os.path.join(SRC, "style.css"), encoding="utf-8").read() + "\n" + css_text
    open(os.path.join(outdir, "style.css"), "w", encoding="utf-8").write(css_text)
    shutil.copy(os.path.join(SRC, js), os.path.join(outdir, js))
PFX = ""
# a 404 page (Cloudflare Pages shows /404.html for any missing address), plus sitemap, robots and caching rules
SEO["404"] = dict(title=f"Page not found | {NAME}", desc="This page does not exist.", image=None, type="website", ld=[])
PFX = ""
nf_body = f'''<section class="nf"><h1>Page not found</h1><p>That address does not exist or has moved.</p><p><a class="btn" href="index.html">Back to home</a> <a class="link" href="works.html">See the works</a></p></section>'''
open(os.path.join(SITE, "404.html"), "w", encoding="utf-8").write(
    page_shell("gallery", "404", SEO["404"]["title"], "", nf_body, gallery_header("404"), gallery_footer(), FONTS_NEW).replace("<head>", '<head><base href="/">', 1))
sm = ['<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">']
for key in ALL_KEYS:
    im = SEO[key].get("image")
    imgxml = f"<image:image><image:loc>{e(abs_img(im, SEO[key].get('alpha', False)))}</image:loc></image:image>" if im else ""
    sm.append(f"<url><loc>{e(page_url(key))}</loc><lastmod>{TODAY}</lastmod>{imgxml}</url>")
sm.append("</urlset>\n")
open(os.path.join(SITE, "sitemap.xml"), "w", encoding="utf-8").write("\n".join(sm))
open(os.path.join(SITE, "robots.txt"), "w").write(f"User-agent: *\nAllow: /\n\nSitemap: {SITE_URL}/sitemap.xml\n")
open(os.path.join(SITE, "_headers"), "w").write("/img/*\n  Cache-Control: public, max-age=31536000, immutable\n/*.css\n  Cache-Control: public, max-age=3600\n/*.js\n  Cache-Control: public, max-age=3600\n/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n")
for f in ("common.js", "picker.css"):
    shutil.copy(os.path.join(SRC, f), SITE)

# images: with Pillow every photo is already written as small WebP files; otherwise copy the originals
os.makedirs(os.path.join(SITE, "img"), exist_ok=True)
if Image is None:
    shutil.copytree(os.path.join(SRC, "img"), os.path.join(SITE, "img"), dirs_exist_ok=True)
else:
    shutil.copy(os.path.join(SRC, "img", "logo.png"), os.path.join(SITE, "img"))

if PUB:                                   # copy for the preview tool: same files, home page without <html>/<head>
    shutil.rmtree(PUB, ignore_errors=True)
    shutil.copytree(SITE, PUB)
    open(os.path.join(PUB, "index.html"), "w", encoding="utf-8").write(wrapped_index)

print("built", count, "pages in 3 layouts;", "images optimised" if Image is not None else "Pillow not installed: originals used")
