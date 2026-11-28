#!/usr/bin/env python3
"""
Link, redirect and network checks against a RUNNING demo-mode build.

    python3 scripts/check-links.py [http://localhost:3000] [--external]

What it does
  * Crawls the whole site four times (signed out, member, affiliate, administrator) and
    follows every link on every page: no dead links, no anchors pointing at nothing, every
    image loads, external links open safely in a new tab.
  * Checks that the OLD website's addresses redirect to the matching new page.
  * Checks robots.txt, the sitemap, the "page not found" page, caching and compression.
  * Checks that rate limits follow the visitor's real network address and cannot be dodged
    by typing a fake X-Forwarded-For header.
  * With --external, also checks that each outside website and video really responds.

Rows it creates are removed at the end. Use a development database only.
"""
import html, json, os, re, subprocess, sys, tempfile, urllib.parse

ARGS = [a for a in sys.argv[1:] if not a.startswith("--")]
BASE = (ARGS[0] if ARGS else "http://localhost:3000").rstrip("/")
EXTERNAL = "--external" in sys.argv
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENV = {}
for name in (".env", ".env.local"):
    p = os.path.join(ROOT, name)
    if os.path.exists(p):
        ENV.update(line.strip().split("=", 1) for line in open(p) if "=" in line and not line.lstrip().startswith("#"))
DEMO_FILE = os.path.join(ROOT, "demo.config.json")
DEMO = json.load(open(DEMO_FILE)) if os.path.exists(DEMO_FILE) else {}
# Settings given in the environment win over the files (scripts/with-demo-copy.sh relies on this).
ENV.update({k: os.environ[k] for k in ("DATABASE_URL", "DEMO_PASSWORD") if k in os.environ})
PW = ENV.get("DEMO_PASSWORD") or DEMO.get("password")
NEEDS_DEMO = "This check signs in as the sample accounts, so it needs a copy of the site running in demo mode.\nDemo mode is off in this project. Run:  bash scripts/with-demo-copy.sh   (see Tests in the README)."
if not PW or "Demo accounts" not in subprocess.run(["curl", "-s", "-m", "20", BASE + "/login"], capture_output=True, text=True).stdout:
    sys.exit(NEEDS_DEMO)
DB = ENV.get("DATABASE_URL", "")
results = []

# Old WordPress address -> the page that replaces it. Kept in step with next.config.ts.
OLD_ADDRESSES = {
    "/index.php/about-us/": "/about",
    "/index.php/training-partner/": "/training-partner",
    "/index.php/application/": "/application",
    "/index.php/contact-us/": "/contact",
    "/index.php/sponsorship-memberships/": "/membership",
    "/index.php/bronze-advantages-benefits/": "/membership/bronze",
    "/index.php/affiliate-advantages-benefits/": "/membership/affiliate",
    "/index.php/silver-advantages-benefits/": "/membership",
    "/index.php/gold-advantages-benefits/": "/membership",
    "/index.php/platinum-advantages-benefits/": "/membership",
    "/index.php/our-faqs/": "/faqs",
    "/index.php/our-volunteers/": "/volunteer",
    "/index.php/privacy-policy-2/": "/privacy",
    "/index.php/terms-conditions/": "/terms",
    "/index.php/donation/donate-now-right-sidebar/": "/donate",
    "/index.php/donation/donation-details-right-sidebar/": "/donate",
    "/index.php/donation/donation-details-01-left-sidebar/": "/donate",
    "/donation/donation-details-right-sidebar/": "/donate",
    "/index.php/donations/fundraising-campaign/": "/donate",
    "/index.php/donations/givewp-donation-form-3-2/": "/donate",
    "/index.php/2026/01/24/registration/": "/membership",
    # Same pages without the "index.php" part, which WordPress also answers to.
    "/about-us/": "/about",
    "/contact-us/": "/contact",
    "/our-faqs/": "/faqs",
    "/bronze-advantages-benefits/": "/membership/bronze",
    # Pages with no equivalent (theme demo content) go to the homepage rather than an error.
    "/index.php/gallery-grid/": "/",
    "/index.php/services-grid-01/": "/",
    "/index.php/2026/01/20/hello-world/": "/",
    "/index.php/2025/03/22/today-health-insurance-blog-off-deductible-insecure-additional-help/": "/",
    "/index.php/": "/",
}


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS  " if ok else "FAIL  ") + name + (f"   [{detail}]" if detail and not ok else ""))


def sql(q):
    return subprocess.run(["psql", DB, "-At", "-c", q], capture_output=True, text=True).stdout.strip() if DB else ""


def curl(path, jar=None, extra=None, head_only=False):
    url = path if path.startswith("http") else BASE + path
    args = ["curl", "-s", "-m", "30"] + (["-I"] if head_only else ["-D", "-"])
    if jar:
        args += ["-b", jar, "-c", jar]
    out = subprocess.run(args + (extra or []) + [url], capture_output=True, text=True, errors="replace").stdout.replace("\r\n", "\n")
    head, _, body = out.partition("\n\n")
    lines = head.split("\n")
    try:
        status = int(lines[0].split()[1])
    except (IndexError, ValueError):
        return 0, {}, ""
    headers = {}
    for line in lines[1:]:
        if ": " in line:
            k, v = line.split(": ", 1)
            headers[k.lower()] = v.strip()
    return status, headers, body


def local(location):
    u = urllib.parse.urlparse(location)
    return u.path + ("?" + u.query if u.query else "")


def follow(path, jar=None, max_hops=5):
    """Follows redirects by hand. Returns (final status, final path, hops, body)."""
    hops = []
    status, headers, body = curl(path, jar)
    while status in (301, 302, 303, 307, 308) and len(hops) < max_hops:
        path = local(headers.get("location", ""))
        hops.append((status, path))
        status, headers, body = curl(path, jar)
    return status, path, hops, body


LOGIN_FIELDS = []


def login_form():
    if not LOGIN_FIELDS:
        _, _, body = curl("/login")
        form = re.search(r"<form[^>]*>.*?</form>", body[body.index('id="main"'):], flags=re.S).group(0)
        for n, v in re.findall(r'<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?', form):
            LOGIN_FIELDS.extend(["--form-string", f"{html.unescape(n)}={html.unescape(v)}"])
    return LOGIN_FIELDS


def post_login(identifier, password, jar=None, headers=None):
    extra = ["-H", f"Origin: {BASE}"]
    for h in headers or []:
        extra += ["-H", h]
    return curl("/login", jar, extra + login_form() + ["--form-string", f"identifier={identifier}", "--form-string", f"password={password}"])


def sign_in(email):
    jar = tempfile.NamedTemporaryFile(delete=False).name
    status, _, _ = post_login(email, PW, jar)
    return jar if status == 303 else None


A_TAG = re.compile(r"<a\b([^>]*)>", re.S)
ATTR = re.compile(r'([a-zA-Z-]+)="([^"]*)"')
REDIRECT = (301, 302, 303, 307, 308)


def crawl(role, jar, limit=150):
    pages, queue, crawled, links, images = {}, ["/"], [], {}, {}

    def get(url):
        if url not in pages:
            status, headers, body = curl(url, jar)
            text = html.unescape(re.sub(r"<script\b.*?</script>", "", body, flags=re.S)) if status == 200 else ""
            pages[url] = (status, headers.get("location", ""), text)
        return pages[url]

    while queue and len(crawled) < limit:
        url = queue.pop(0)
        if url in crawled:
            continue
        crawled.append(url)
        status, _, body = get(url)
        if status != 200:
            continue
        for tag in A_TAG.findall(body):
            attrs = dict(ATTR.findall(tag))
            href = attrs.get("href")
            if href is None:
                continue
            links.setdefault(href, {"pages": [], "attrs": attrs})["pages"].append(url)
            if href.startswith("/") and not href.startswith("//"):
                target = href.split("#")[0]
                if target and target not in crawled and target not in queue and not target.startswith(("/api/", "/_next/")):
                    queue.append(target)
        for src in re.findall(r'<img\b[^>]*\bsrc="([^"]+)"', body):
            images.setdefault(src, url)

    dead, anchors, unsafe, malformed, to_login, external = [], [], [], [], [], set()
    for href, info in links.items():
        where = info["pages"][0]
        if href.startswith("#"):
            for page in set(info["pages"]):
                if len(href) > 1 and f'id="{href[1:]}"' not in pages[page][2]:
                    anchors.append(f"{href} on {page}")
        elif href.startswith("/") and not href.startswith("//"):
            target, _, frag = href.partition("#")
            status, location, body = get(target)
            hops = 0
            while status in REDIRECT and hops < 5:
                target = local(location)
                status, location, body = get(target)
                hops += 1
            if status != 200:
                dead.append(f"{href} -> {status} (linked from {where})")
            elif target.startswith("/login") and not href.startswith("/login"):
                to_login.append(href)
            elif frag and f'id="{frag}"' not in body:
                anchors.append(f"{href} (linked from {where})")
        elif href.startswith(("http://", "https://")):
            external.add(href)
            rel = info["attrs"].get("rel", "")
            if info["attrs"].get("target") != "_blank" or "noopener" not in rel:
                unsafe.append(f"{href} on {where}")
            if href.startswith("http://"):
                malformed.append(f"not https: {href}")
        elif href.startswith("mailto:"):
            if not re.fullmatch(r"mailto:[^@\s]+@[^@\s]+\.[a-z]{2,}", href):
                malformed.append(href)
        elif href.startswith("tel:"):
            if not re.fullmatch(r"tel:\+?\d{9,15}", href):
                malformed.append(href)
        else:
            malformed.append(f"{href} on {where}")

    broken = []
    for src, where in images.items():
        status, headers, _ = curl(src, jar, ["-o", "/dev/null"])
        if status != 200 or not headers.get("content-type", "").startswith("image/"):
            broken.append(f"{src[:80]} -> {status} (on {where})")

    ok_pages = [u for u in crawled if pages[u][0] == 200]
    check(f"links ({role}): {len(ok_pages)} pages crawled, {len(links)} different links followed, none dead", not dead, "; ".join(dead[:6]))
    check(f"links ({role}): every in-page anchor points at something that exists", not anchors, "; ".join(anchors[:6]))
    check(f"links ({role}): outside links open in a new tab safely; email and phone links are well formed", not unsafe and not malformed, "; ".join((unsafe + malformed)[:6]))
    check(f"images ({role}): all {len(images)} images load", not broken, "; ".join(broken[:4]))
    return {"pages": ok_pages, "external": external, "to_login": sorted(set(to_login)), "text": {u: pages[u][2] for u in ok_pages}}


started = sql("select now()")
print(f"Checking {BASE}\n")

# ---------- 1. every link, for every kind of user ----------
print("== Links and images")
visitor = crawl("visitor", None)
check("links (visitor): links that need an account lead to Member Login, not an error", set(visitor["to_login"]) <= {"/dashboard", "/dashboard/affiliate"}, str(visitor["to_login"]))
all_external = set(visitor["external"])
for role, email in (("member", "member@demo.test"), ("affiliate", "affiliate@demo.test"), ("administrator", "admin@demo.test")):
    jar = sign_in(email)
    check(f"sign-in ({role}) through the plain form", jar is not None)
    if jar:
        all_external |= crawl(role, jar)["external"]

# ---------- 2. addresses from the old website ----------
print("\n== Old website addresses")
wrong = []
for old, new in OLD_ADDRESSES.items():
    status, final, hops, _ = follow(old)
    if not (status == 200 and final == new and hops and all(h[0] in REDIRECT for h in hops)):
        wrong.append(f"{old} -> {status} {final}")
check(f"all {len(OLD_ADDRESSES)} old addresses redirect to the matching new page", not wrong, f"{len(wrong)} wrong, e.g. " + "; ".join(wrong[:3]))
status, final, hops, _ = follow("/index.php/some-page-we-do-not-know/")
check("an unknown old address goes to the homepage instead of an error", status == 200 and final == "/", f"{status} {final}")
status, headers, _ = curl("/index.php/about-us/")
check("matching pages use a permanent redirect, so search engines update their listings", status == 308 or follow("/index.php/about-us/")[2][-1][0] == 308, str(status))

# ---------- 3. addresses typed slightly differently, and missing pages ----------
print("\n== Address handling")
status, final, hops, _ = follow("/about/")
check("a trailing slash still reaches the page (/about/ -> /about)", status == 200 and final == "/about", f"{status} {final}")
status, headers, body = curl("/this-page-does-not-exist")
main = body[body.index('id="main"'):body.index("<footer")] if 'id="main"' in body and "<footer" in body else ""
main_links = set(re.findall(r'href="(/[^"#]*)"', main))
check("a missing page answers 404 (so search engines drop it)", status == 404, str(status))
check("the 'page not found' page keeps the site menu and offers ways onward", "<header" in body and len(main_links) >= 4 and "/" in main_links, f"links in page body: {sorted(main_links)}")
status, _, _ = curl("/", head_only=True)
check("HEAD requests are answered (uptime monitors use them)", status == 200, str(status))
status, headers, body = curl("/robots.txt")
check("robots.txt exists and keeps private areas out of search engines", status == 200 and "Disallow: /dashboard" in body and "Disallow: /admin" in body and "Sitemap:" in body, f"{status}")
status, headers, body = curl("/sitemap.xml")
locs = [local(u) or "/" for u in re.findall(r"<loc>([^<]+)</loc>", body)]
bad = [u for u in locs if curl(u)[0] != 200]
private = [u for u in locs if u.startswith(("/dashboard", "/admin", "/payment", "/reset-password", "/api"))]
check(f"sitemap.xml lists the public pages ({len(locs)}), every one loads, and nothing private is listed", status == 200 and len(locs) >= 15 and not bad and not private, f"status {status}, {len(locs)} urls, bad {bad[:3]}, private {private[:3]}")
missing = sorted(set(visitor["pages"]) - set(locs) - {"/login", "/forgot-password"})
check("every public page a visitor can reach is in the sitemap", status == 200 and not missing, str(missing))

# ---------- 4. caching and compression ----------
print("\n== Caching and compression")
status, headers, body = curl("/", extra=["-H", "Accept-Encoding: gzip, br", "--output", "/dev/null"])
check("pages are compressed in transit", headers.get("content-encoding") in ("gzip", "br"), headers.get("content-encoding", "none"))
check("pages are never stored by shared caches (they show who is signed in)", "no-store" in headers.get("cache-control", "") or "private" in headers.get("cache-control", ""), headers.get("cache-control", ""))
_, _, home = curl("/")
assets = sorted(set(re.findall(r'"(/_next/static/[^"]+\.(?:js|css))"', home)))
uncached, uncompressed = [], []
for asset in assets[:12]:
    status, headers, _ = curl(asset, extra=["-H", "Accept-Encoding: gzip, br", "--output", "/dev/null"])
    if status != 200 or "immutable" not in headers.get("cache-control", ""):
        uncached.append(asset)
    if headers.get("content-encoding") not in ("gzip", "br"):
        uncompressed.append(asset)
check(f"scripts and styles ({len(assets)}) are cached long-term by the browser and compressed", assets and not uncached and not uncompressed, f"uncached {uncached[:2]} uncompressed {uncompressed[:2]}")
img = re.search(r'"(/_next/image\?url=[^" ]+)', html.unescape(home))
if img:
    status, headers, _ = curl(img.group(1), extra=["-H", "Accept: image/avif,image/webp,*/*", "--output", "/dev/null"])
    check("photographs are sent in a modern compact format and cached", status == 200 and headers.get("content-type", "") in ("image/webp", "image/avif") and "max-age" in headers.get("cache-control", ""), f"{status} {headers.get('content-type')} {headers.get('cache-control')}")
status, headers, _ = curl("/dashboard")
check("private pages are never cached", status in REDIRECT and "no-store" in headers.get("cache-control", "no-store"), headers.get("cache-control", ""))

# ---------- 5. rate limits follow the real network address ----------
print("\n== Network identity for rate limits")
who = f"xff{os.getpid()}@e2e.test.invalid"
outcomes = []
for i in range(9):
    # The left-hand entries are whatever the visitor chooses to send; only the last one is added by our proxy.
    _, _, body = post_login(who, "wrong-password-1", headers=[f"X-Forwarded-For: 198.51.100.{i + 1}, 10.9.9.9"])
    outcomes.append("blocked" if "Too many sign-in attempts" in body else "refused" if "incorrect" in body else "other")
check("faking the X-Forwarded-For header does not dodge the sign-in limit (8 tries, then blocked)", outcomes == ["refused"] * 8 + ["blocked"], str(outcomes))
_, _, body = post_login(who, "wrong-password-1", headers=["X-Forwarded-For: 10.9.9.9, 10.8.8.8"])
check("a different real network is counted separately, so one person cannot lock out a whole school", "incorrect" in body and "Too many" not in body)

# ---------- 6. outside websites ----------
print("\n== Outside links")
print("      " + "\n      ".join(sorted(all_external)))
if EXTERNAL:
    for url in sorted(all_external):
        # Sent with ordinary browser headers: some providers refuse bare automated requests.
        code = subprocess.run(["curl", "-s", "-o", "/dev/null", "-L", "-m", "25", "-A", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36", "-H", "Accept: text/html,application/xhtml+xml", "-H", "Accept-Language: en-GB,en", "-w", "%{http_code}", url], capture_output=True, text=True).stdout
        if "wa.me" in url or "youtube.com" in url:
            continue
        check(f"outside site responds: {url}", code.startswith(("2", "3")), code)
    for video in sorted(set(re.findall(r"youtube\.com/watch\?v=([\w-]+)", " ".join(all_external)))):
        code = subprocess.run(["curl", "-s", "-o", "/dev/null", "-m", "25", "-w", "%{http_code}", f"https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={video}&format=json"], capture_output=True, text=True).stdout
        check(f"video {video} exists on YouTube and allows embedding", code == "200", code)
    wa = sorted(u for u in all_external if "wa.me" in u)
    check("WhatsApp link uses a full international number", bool(wa) and all(re.fullmatch(r"https://wa\.me/\d{11,15}", u) for u in wa), str(wa))
else:
    print("      (run with --external to check that these sites and videos respond)")

if DB and started:
    sql(f"delete from rate_limits where window_start >= '{started}'; delete from sessions where created_at >= '{started}'; delete from audit_log where created_at >= '{started}' and action in ('login.failed', 'login.success', 'access.exported');")

print(f"\n{sum(results)}/{len(results)} checks passed")
sys.exit(0 if all(results) else 1)
