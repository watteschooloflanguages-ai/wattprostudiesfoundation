#!/usr/bin/env python3
"""
Checks the pictures on a RUNNING copy of the site.

    python3 scripts/check-images.py [http://localhost:3000] [second address to compare]

It needs no sign-in and no demo mode, so it can be pointed at the live site after launch:

    python3 scripts/check-images.py https://foundation.wattprostudies.com

For every public page it checks that each picture really loads from this site, and that every
picture file in src/assets/images appears on at least one page. Given a second address, it also
checks that both copies show exactly the same pictures on every page (for example a demo preview
against the real site).
"""
import html, os, re, subprocess, sys, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILES = sorted(f for f in os.listdir(os.path.join(ROOT, "src", "assets", "images")) if f != "index.ts")
bases = [a.rstrip("/") for a in sys.argv[1:3]] or ["http://localhost:3000"]
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS  " if ok else "FAIL  ") + name + (f"   [{detail}]" if detail and not ok else ""))


def get(url, want_body=True):
    args = ["curl", "-s", "-m", "40", "-D", "-"] + ([] if want_body else ["-o", "/dev/null"]) + ["-w", "\n%{size_download}", url]
    out = subprocess.run(args, capture_output=True, text=True, errors="replace").stdout.replace("\r\n", "\n")
    head, _, rest = out.partition("\n\n")
    body, _, size = rest.rpartition("\n")
    lines = head.split("\n")
    try:
        status = int(lines[0].split()[1])
    except (IndexError, ValueError):
        return 0, "", "", 0
    ctype = next((l.split(": ", 1)[1] for l in lines[1:] if l.lower().startswith("content-type: ")), "")
    return status, ctype, body, int(size or 0)


def which_file(src):
    """Maps a picture address back to its file in src/assets/images (built names carry an extra code)."""
    inner = urllib.parse.parse_qs(urllib.parse.urlparse(src).query).get("url", [src])[0]
    base = inner.rsplit("/", 1)[-1]
    matches = [f for f in FILES if base.startswith(f.rsplit(".", 1)[0] + ".") and base.endswith("." + f.rsplit(".", 1)[1])]
    return max(matches, key=len) if matches else None


def survey(base):
    host = urllib.parse.urlparse(base).netloc
    status, _, body, _ = get(base + "/sitemap.xml")
    pages = [urllib.parse.urlparse(u).path or "/" for u in re.findall(r"<loc>([^<]+)</loc>", body)] + ["/login", "/forgot-password", "/a-page-that-does-not-exist"]
    _, _, home, _ = get(base + "/")
    demo = "Demo preview" in home
    print(f"\n== {base}   (demo mode: {'ON' if demo else 'off'}; {len(pages)} pages)")
    loaded, problems, outside, unknown, per_page = {}, [], [], [], {}
    for page in pages:
        status, _, body, _ = get(base + page)
        if status not in (200, 404):
            problems.append(f"{page} answered {status}")
            continue
        main = re.sub(r"<script\b.*?</script>", "", body, flags=re.S)
        shown = set()
        for tag in re.findall(r"<img\b[^>]*>", main):
            m = re.search(r'\bsrc="([^"]+)"', tag)
            if not m:
                continue
            src = html.unescape(m.group(1))
            if src.startswith("data:"):
                continue
            u = urllib.parse.urlparse(src)
            if u.netloc and u.netloc != host:
                outside.append(f"{page}: {src[:70]}")
                continue
            if src not in loaded:
                s, ctype, _, size = get(base + src if src.startswith("/") else src, want_body=False)
                loaded[src] = s == 200 and ctype.startswith("image/") and size > 500
                if not loaded[src]:
                    problems.append(f"{page}: {src[:70]} -> {s} {ctype} {size} bytes")
            file = which_file(src)
            if file:
                shown.add(file)
            elif "/api/affiliate-logo/" not in src:
                unknown.append(f"{page}: {src[:70]}")
        per_page[page] = shown
    used = set().union(*per_page.values()) if per_page else set()
    check(f"all {len(loaded)} picture addresses on {len(per_page)} pages load as real images", not problems, "; ".join(problems[:4]))
    check("every picture comes from this site, none from another website", not outside, "; ".join(outside[:3]))
    check("every picture shown is one of the files in src/assets/images", not unknown, "; ".join(unknown[:3]))
    check(f"every one of the {len(FILES)} picture files appears on at least one page", used == set(FILES), "not shown anywhere: " + ", ".join(sorted(set(FILES) - used)))
    check("every page shows at least the logo and its banner or hero picture", all(len(v) >= 2 for v in per_page.values()), "; ".join(p for p, v in per_page.items() if len(v) < 2))
    return demo, per_page


surveys = [survey(b) for b in bases]
print("\n== Pictures on each page")
for page, shown in surveys[0][1].items():
    print(f"   {page:32s} {len(shown)}  " + ", ".join(sorted(f.rsplit('.', 1)[0] for f in shown)))
if len(surveys) == 2:
    (demo_a, a), (demo_b, b) = surveys
    print(f"\n== Comparing {bases[0]} (demo {'ON' if demo_a else 'off'}) with {bases[1]} (demo {'ON' if demo_b else 'off'})")
    different = [p for p in sorted(set(a) | set(b)) if a.get(p) != b.get(p)]
    check("both copies show exactly the same pictures on every page", not different, "; ".join(different[:5]))

print(f"\n{sum(results)}/{len(results)} checks passed")
sys.exit(0 if all(results) else 1)
