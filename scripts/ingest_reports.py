#!/usr/bin/env python3
"""Merge the official UN report catalogue into the chatbot's report library,
then download and cache each report's text.

    python3 scripts/ingest_reports.py merge
        Offline. Adds every catalogue entry (data/reports/un_reports_catalogue.json)
        to reports_catalog.json, de-duplicated by URL against what is already
        there and against reports already cached in reports_cache/. Nothing is
        overwritten: an existing record keeps its fields; a duplicate is skipped
        and listed.

    python3 scripts/ingest_reports.py fetch [--limit N]
        Network. For each catalogue record not yet cached, in priority order
        (appeal and results, then stats, then flagship, board and update):
        download it once, extract its text exactly as the chatbot's read_report
        does, and save it to reports_cache/ under the record's own URL, keeping
        the original URL, title, date and organisation. Landing pages are
        followed to their own Download link; if none is found the page text is
        cached and the record is flagged needs_pdf. At most one request every 2
        seconds per domain, with a clear User-Agent. Writes
        data/reports/ingest_report.json: what was cached, what was skipped, and
        every URL that failed (404, redirect to a home page, login), which is
        never replaced by a guessed URL.

The PDFs themselves are not committed (hundreds of MB): the cached copy the
chatbot reads is the extracted text, as for the reports already cached; each
cache record keeps the PDF's address, byte size and SHA-256 so it can be
checked against the original.
"""
import asyncio
import hashlib
import json
import re
import sys
import time
from pathlib import Path
from urllib.parse import urljoin, urlparse

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

CATALOGUE = ROOT / "data" / "reports" / "un_reports_catalogue.json"
LIBRARY = ROOT / "reports_catalog.json"
CACHE = ROOT / "reports_cache"
REPORT = ROOT / "data" / "reports" / "ingest_report.json"

PRIORITY = {"appeal": 0, "results": 0, "stats": 1, "flagship": 2, "board": 2, "update": 2}
ORG_CODES = {"UNHCR": "unhcr", "UNICEF": "unicef", "WHO": "who", "UNEP": "unep", "UNFPA": "unfpa", "UNOPS": "unops"}


def org_code(agency: str) -> str:
    """The chatbot's short organisation code. A joint record (for example
    "UNHCR / IOM (R4V)") is filed under the UN agency named first."""
    for part in re.split(r"[/,]", agency):
        code = ORG_CODES.get(part.strip().split(" ")[0])
        if code:
            return code
    for name, code in ORG_CODES.items():
        if name in agency:
            return code
    return ""


def cache_key(url: str) -> str:
    return hashlib.sha256(url.encode()).hexdigest()[:20]


def today() -> str:
    return time.strftime("%Y-%m-%d", time.gmtime())


# ---------------------------------------------------------------- merge
def merge():
    catalogue = json.loads(CATALOGUE.read_text())
    library = json.loads(LIBRARY.read_text()) if LIBRARY.exists() else []
    known = {r["url"] for r in library}
    for meta in CACHE.glob("*.json"):
        try:
            known.add(json.loads(meta.read_text())["url"])
        except (ValueError, KeyError, OSError):
            pass
    added, skipped = [], []
    seen_now = set()
    for c in sorted(catalogue, key=lambda c: PRIORITY.get(c["kind"], 3)):
        url = c["url"].strip()
        if url in known or url in seen_now:
            skipped.append({"id": c["id"], "url": url, "title": c["title"]})
            continue
        seen_now.add(url)
        published = c.get("published") or ""
        rec = {
            "title": c["title"],
            "url": url,
            "org": org_code(c["agency"]),
            "organisation": c["agency"],
            "published": today() if published == "live page" else published,
            "published_note": "live page: no fixed publication date; this is the date it was added" if published == "live page" else "",
            "landing_url": c.get("landing_url") or "",
            "reporting_year": c.get("reporting_year") or "",
            "kind": c.get("kind") or "",
            "verification": c.get("verification") or "",
            "catalogue_id": c["id"],
        }
        library.append({k: v for k, v in rec.items() if v != ""})
        added.append(c["id"])
    LIBRARY.write_text(json.dumps(library, indent=2, ensure_ascii=False) + "\n")
    print(f"merge: {len(added)} added, {len(skipped)} skipped as duplicates (by URL); library now {len(library)} records")
    for s in skipped:
        print(f"  duplicate: {s['id']}  {s['url']}")
    return added, skipped


# ---------------------------------------------------------------- fetch
UA = "SaberUNDataBot/1.0 (+https://saber-mejaat-mcp-ai-un.fly.dev; reads official UN reports for a public dashboard)"
_last = {}


async def polite_get(client, url):
    """One request at most every 2 seconds per domain."""
    host = urlparse(url).hostname or ""
    wait = _last.get(host, 0) + 2.0 - time.monotonic()
    if wait > 0:
        await asyncio.sleep(wait)
    _last[host] = time.monotonic()
    return await client.get(url, headers={"User-Agent": UA}, follow_redirects=True, timeout=90)


LOGIN_WORDS = ("sign in", "log in", "login", "single sign-on")


def failure_kind(resp, original):
    server = resp.headers.get("server", "").lower()
    if resp.status_code == 403 and "cloudflare" in server:
        return "HTTP 403: the site's bot protection (Cloudflare) refused automated access"
    if resp.status_code == 202 and "awselb" in server:
        return "HTTP 202: a bot-check page (AWS WAF challenge) instead of the document"
    if resp.status_code in (401, 403):
        return f"HTTP {resp.status_code} (login or access restricted)"
    if resp.status_code == 202:
        return "HTTP 202: no document returned (the request was only accepted)"
    if resp.status_code >= 400:
        return f"HTTP {resp.status_code}"
    final = urlparse(str(resp.url))
    if any(w in (final.path + final.query).lower() for w in ("turnstile", "challenge", "captcha")):
        return f"redirected to a bot-check page ({final.hostname})"
    if resp.history and final.path in ("", "/") and urlparse(original).path not in ("", "/"):
        return f"redirected to a home page ({resp.url})"
    if resp.history and any(w in final.path.lower() for w in ("login", "signin", "sso")):
        return f"redirected to a login page ({resp.url})"
    return None


def is_pdf(resp, url):
    return "pdf" in resp.headers.get("content-type", "").lower() or resp.content[:5] == b"%PDF-"


def find_download_link(html, base, org):
    """The page's own Download link to a PDF: an anchor whose text or
    attributes say download, or any link to a .pdf, on an official domain.
    Nothing is constructed or guessed: only links present on the page."""
    from bs4 import BeautifulSoup
    import main
    soup = BeautifulSoup(html, "html.parser")
    cands = []
    for a in soup.find_all("a", href=True):
        href = urljoin(base, a["href"].strip())
        host = urlparse(href).hostname or ""
        if not any(host == d or host.endswith("." + d) for d in main.ALLOWED_REPORT_DOMAINS):
            continue
        text = (a.get_text(" ", strip=True) + " " + " ".join(a.get("class", [])) + " " + (a.get("title") or "")).lower()
        path = urlparse(href).path.lower()
        score = 0
        if path.endswith(".pdf"):
            score += 2
        if "/documents/download/" in path or "/file/" in path:
            score += 2
        if "download" in text or a.has_attr("download"):
            score += 3
        if "english" in text or "-en" in path or "_en" in path:
            score += 1
        if score >= 2:
            cands.append((score, href))
    cands.sort(key=lambda x: -x[0])
    return cands[0][1] if cands else None


async def fetch(limit=None):
    import httpx
    import main
    library = json.loads(LIBRARY.read_text())
    catalogue = {c["url"]: c for c in json.loads(CATALOGUE.read_text())}
    todo = [r for r in library if r["url"] in catalogue and not (CACHE / f"{cache_key(r['url'])}.txt").exists()]
    todo.sort(key=lambda r: PRIORITY.get(r.get("kind", ""), 3))
    if limit:
        todo = todo[:limit]
    report = json.loads(REPORT.read_text()) if REPORT.exists() else {}
    cached, flagged, failed = [], [], []
    # The two "cited" links are checked first, as asked.
    todo.sort(key=lambda r: 0 if r.get("verification") == "cited" else 1)
    async with httpx.AsyncClient() as client:
        for rec in todo:
            url = rec["url"]
            try:
                resp = await polite_get(client, url)
            except Exception as e:
                failed.append({"id": rec.get("catalogue_id"), "url": url, "title": rec["title"], "reason": f"network error: {e.__class__.__name__}: {e}"})
                print("FAIL", url, e)
                continue
            why = failure_kind(resp, url)
            if why:
                failed.append({"id": rec.get("catalogue_id"), "url": url, "title": rec["title"], "reason": why})
                print("FAIL", url, why)
                continue
            pdf_url, data, ctype = str(resp.url), resp.content, resp.headers.get("content-type", "")
            needs_pdf = False
            if not is_pdf(resp, url):
                link = find_download_link(resp.text, str(resp.url), rec.get("org"))
                if link:
                    try:
                        r2 = await polite_get(client, link)
                        why2 = failure_kind(r2, link)
                        if not why2 and is_pdf(r2, link):
                            pdf_url, data, ctype = str(r2.url), r2.content, r2.headers.get("content-type", "")
                        else:
                            needs_pdf = True
                    except Exception:
                        needs_pdf = True
                else:
                    needs_pdf = True
            if len(data) > main.MAX_PDF_BYTES:
                failed.append({"id": rec.get("catalogue_id"), "url": url, "title": rec["title"], "reason": f"larger than the {main.MAX_PDF_BYTES // 2**20}MB limit ({len(data) // 2**20}MB)"})
                continue
            text, err = main._extract_report_text(pdf_url, data, ctype)
            if not err and len(text) < 600 and any(w in text.lower() for w in ("not available", "not found", "error page", "page not found")):
                err = "the page says the document is not available"
            if err:
                failed.append({"id": rec.get("catalogue_id"), "url": url, "title": rec["title"], "reason": err})
                print("FAIL", url, err)
                continue
            # Cached under the record's own URL, so read_report(url) finds it.
            main._save_cached_report(url, text, rec["title"], rec.get("org", ""))
            meta_path = CACHE / f"{cache_key(url)}.json"
            meta = json.loads(meta_path.read_text())
            meta.update({
                "organisation": rec.get("organisation", ""), "published": rec.get("published", ""),
                "kind": rec.get("kind", ""), "reporting_year": rec.get("reporting_year", ""),
                "verification": rec.get("verification", ""), "landing_url": rec.get("landing_url", ""),
                "source_document_url": pdf_url if pdf_url != url else "",
                "source_bytes": len(data), "source_sha256": hashlib.sha256(data).hexdigest(),
            })
            if needs_pdf:
                meta["needs_pdf"] = True
                rec["needs_pdf"] = True
                flagged.append({"id": rec.get("catalogue_id"), "url": url, "title": rec["title"]})
            meta_path.write_text(json.dumps({k: v for k, v in meta.items() if v not in ("", None)}, indent=2, ensure_ascii=False))
            cached.append(rec.get("catalogue_id"))
            print("OK  ", url, "(page text only, needs_pdf)" if needs_pdf else "")
    LIBRARY.write_text(json.dumps(library, indent=2, ensure_ascii=False) + "\n")
    report.update({
        "run_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "cached_this_run": cached, "needs_pdf": flagged, "failed": failed,
    })
    REPORT.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    print(f"fetch: {len(cached)} cached ({len(flagged)} page text only, needs_pdf), {len(failed)} failed")
    for f in failed:
        print(f"  FAILED {f['id']}: {f['url']} - {f['reason']}")


async def probe():
    """Diagnostics: one request per URL below with each User-Agent, printing
    the status code (which sites accept automated reading, and how)."""
    import httpx
    uas = {"bot": UA, "bot-compatible": "Mozilla/5.0 (compatible; " + UA + ")"}
    urls = ["https://www.unhcr.org/sites/default/files/2025-12/global-appeal-2026.pdf",
            "https://data.unhcr.org/en/documents/details/121204",
            "https://www.unicef.org/reports/unicef-annual-report/2025",
            "https://www.who.int/publications/i/item/9789240122482",
            "https://www.unep.org/resources/annual-report-2025",
            "https://www.unfpa.org/swp2026",
            "https://content.unops.org/publications/UNOPS-as-is_EN.pdf",
            "https://digitallibrary.un.org/record/4083696",
            "https://unsd-datacommons.gcp.un-icc.cloud/core/api/v2/observation"]
    async with httpx.AsyncClient() as c:
        for u in urls:
            for name, ua in uas.items():
                await asyncio.sleep(2)
                try:
                    r = await c.get(u, headers={"User-Agent": ua, "Accept": "text/html,application/pdf,*/*"}, follow_redirects=True, timeout=30)
                    print(f"PROBE {r.status_code} {name:15s} {u} -> {r.url} [{r.headers.get('server','')}] {r.headers.get('content-type','')[:30]}")
                except Exception as e:
                    print(f"PROBE ERR {name:15s} {u} {e.__class__.__name__}")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "probe":
        asyncio.run(probe())
        sys.exit(0)
    if cmd == "merge":
        added, skipped = merge()
        REPORT.write_text(json.dumps({"merge": {"added": len(added), "skipped_duplicates": skipped}}, indent=2, ensure_ascii=False) + "\n")
    elif cmd == "fetch":
        lim = int(sys.argv[sys.argv.index("--limit") + 1]) if "--limit" in sys.argv else None
        asyncio.run(fetch(lim))
    else:
        print(__doc__)
