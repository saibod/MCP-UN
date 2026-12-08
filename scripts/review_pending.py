"""Review the reports the chat found on official UN websites (Part E).

When the chat reads a PDF from an allowlisted UN domain that is not in the
report library, main.py writes it to data/reports/pending_additions.json.
Nothing is added to the library automatically. This script lets Saber look
at the list and accept the ones worth keeping.

  python3 scripts/review_pending.py                 # list what is waiting
  python3 scripts/review_pending.py --accept URL    # move one into reports_catalog.json
      [--title "Better title"] [--year 2026] [--kind results] [--published 2026-11-30]

An accepted report is added to reports_catalog.json (the chat's report library)
with verification "opened" (the chat opened and read the document itself), and
removed from the pending list. An existing library record is never overwritten.
"""
import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import un_domains  # noqa: E402

REPORTS = ROOT / "data" / "reports"
PENDING = REPORTS / "pending_additions.json"
LIBRARY = ROOT / "reports_catalog.json"
KINDS = ("appeal", "results", "stats", "flagship", "board", "update")


def _load(path):
    return json.loads(path.read_text()) if path.exists() else []


def _save(path, items):
    path.write_text(json.dumps(items, indent=2, ensure_ascii=False))


def list_pending():
    items = _load(PENDING)
    if not items:
        print("Nothing waiting for review.")
        return
    for i in items:
        print(f"- {i.get('title') or '(no title)'}\n  {i['url']}\n  agency: {i.get('agency')}, found {i.get('fetched_at')} by: {i.get('question_that_found_it')!r}")


def accept(url, title=None, year="", kind="update", published=""):
    if not un_domains.url_allowed(url):
        sys.exit(f"Refusing: {url} is not on an official UN domain.")
    pending = _load(PENDING)
    entry = next((i for i in pending if i["url"] == url), None)
    if entry is None:
        sys.exit(f"Not in {PENDING.name}: {url}")
    library = _load(LIBRARY)
    if not any(r.get("url") == url for r in library):
        org = (entry.get("agency") or un_domains.agency_of(url.split("/")[2]) or "un").lower()
        record = dict(title=title or entry.get("title") or url, url=url, org=org, organisation=org.upper(),
                      published=published, reporting_year=str(year or ""), kind=kind, verification="opened")
        library.append({k: v for k, v in record.items() if v != ""})
        LIBRARY.write_text(json.dumps(library, indent=2, ensure_ascii=False) + "\n")
    _save(PENDING, [i for i in pending if i["url"] != url])
    print(f"Accepted: {url}")


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--accept", metavar="URL")
    p.add_argument("--title")
    p.add_argument("--year", default="")
    p.add_argument("--kind", default="update", choices=KINDS)
    p.add_argument("--published", default="")
    a = p.parse_args(argv)
    if a.accept:
        accept(a.accept, a.title, a.year, a.kind, a.published)
    else:
        list_pending()


if __name__ == "__main__":
    main()
