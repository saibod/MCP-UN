"""UN-only web search (Part A1, A4).

One interface, two adapters (Brave, Tavily), chosen with SEARCH_PROVIDER.
Keys come from the environment only (SEARCH_API_KEY); nothing here logs
them. Every result is post-filtered through un_domains, whatever the
provider says: provider-side domain filters are a convenience, not the
security boundary. Results are cached in memory for 24 hours. No page text
is returned from search: fetching is a separate, allowlisted step.
"""
import os
import time
import logging
from dataclasses import dataclass, asdict
from urllib.parse import urlsplit

import httpx

import un_domains

logger = logging.getLogger("saber")
SEARCH_TIMEOUT = httpx.Timeout(connect=10.0, read=15.0, write=10.0, pool=10.0)
CACHE_TTL = 24 * 3600


@dataclass
class Result:
    title: str
    url: str
    snippet: str = ""
    published: str = ""

    def as_dict(self):
        d = asdict(self)
        d["domain"] = (urlsplit(self.url).hostname or "").lower()
        return d


class SearchProvider:
    name = "none"

    async def search(self, query, domains, max_results):  # -> list[Result]
        raise NotImplementedError


class BraveProvider(SearchProvider):
    """Brave Search API, restricted with site: operators built from the
    allowlist (or one agency's domains)."""
    name = "brave"
    URL = "https://api.search.brave.com/res/v1/web/search"

    def __init__(self, key):
        self.key = key

    async def search(self, query, domains, max_results):
        sites = " OR ".join("site:" + d for d in domains[:12])
        q = f"{query} ({sites})" if sites else query
        async with httpx.AsyncClient(timeout=SEARCH_TIMEOUT) as c:
            r = await c.get(self.URL, params={"q": q, "count": min(20, max_results * 3)},
                            headers={"Accept": "application/json", "X-Subscription-Token": self.key})
            r.raise_for_status()
            data = r.json()
        out = []
        for it in (data.get("web") or {}).get("results", []):
            out.append(Result(title=it.get("title", ""), url=it.get("url", ""), snippet=it.get("description", ""),
                              published=it.get("page_age") or it.get("age") or ""))
        return out


class TavilyProvider(SearchProvider):
    """Tavily search with include_domains set to the allowlist."""
    name = "tavily"
    URL = "https://api.tavily.com/search"

    def __init__(self, key):
        self.key = key

    async def search(self, query, domains, max_results):
        body = {"query": query, "max_results": min(20, max_results * 2), "search_depth": "basic",
                "include_domains": list(domains), "include_answer": False, "include_raw_content": False}
        async with httpx.AsyncClient(timeout=SEARCH_TIMEOUT) as c:
            r = await c.post(self.URL, json=body, headers={"Authorization": f"Bearer {self.key}"})
            r.raise_for_status()
            data = r.json()
        return [Result(title=it.get("title", ""), url=it.get("url", ""), snippet=it.get("content", ""),
                       published=it.get("published_date") or "") for it in data.get("results", [])]


def provider_from_env():
    """The configured provider, or None (web search disabled)."""
    name = (os.environ.get("SEARCH_PROVIDER") or "").strip().lower()
    key = os.environ.get("SEARCH_API_KEY") or ""
    if not name or not key:
        return None
    if name == "brave":
        return BraveProvider(key)
    if name == "tavily":
        return TavilyProvider(key)
    logger.warning(f"SEARCH_PROVIDER={name!r} is not brave or tavily; web search stays off")
    return None


_cache = {}


def _norm(q):
    return " ".join((q or "").lower().split())


async def search_un_web(query, agency=None, year=None, max_results=5, provider=None):
    """Up to max_results UN-only results: title, url, domain, snippet, date."""
    provider = provider or provider_from_env()
    if provider is None:
        return {"error": "disabled", "results": []}
    query = (query or "").strip()
    if not query:
        return {"error": "empty_query", "results": []}
    max_results = max(1, min(10, int(max_results or 5)))
    agency = (agency or "").strip().lower() or None
    domains = un_domains.roots(agency) or un_domains.roots()
    q = f"{query} {year}" if year else query
    key = (provider.name, _norm(q), agency, str(year or ""))
    hit = _cache.get(key)
    if hit and time.time() - hit[0] < CACHE_TTL:
        return {"results": hit[1][:max_results], "cached": True, "provider": provider.name}
    t0 = time.time()
    raw = await provider.search(q, domains, max_results)
    kept = [r.as_dict() for r in raw if un_domains.url_allowed(r.url, agency)]
    # one result per URL
    seen, uniq = set(), []
    for r in kept:
        if r["url"] not in seen:
            seen.add(r["url"]); uniq.append(r)
    logger.info("web search provider=%s query=%r agency=%s results=%s dropped=%d latency_ms=%d",
                provider.name, q, agency, [r["domain"] for r in uniq[:max_results]], len(raw) - len(kept), int((time.time() - t0) * 1000))
    _cache[key] = (time.time(), uniq)
    return {"results": uniq[:max_results], "cached": False, "provider": provider.name}


# ---------- ReliefWeb (OCHA) official API, part of step 4 ----------
RELIEFWEB_URL = "https://api.reliefweb.int/v2/reports"


def reliefweb_enabled():
    return bool((os.environ.get("RELIEFWEB_APPNAME") or "").strip())


async def search_reliefweb(query, limit=5):
    """ReliefWeb's own JSON API. It needs a pre-approved appname (enforced by
    ReliefWeb since 1 November 2025): read from RELIEFWEB_APPNAME, and the
    tool is not offered at all when it is not set."""
    app = (os.environ.get("RELIEFWEB_APPNAME") or "").strip()
    if not app:
        return {"error": "disabled", "results": []}
    body = {"query": {"value": query}, "limit": max(1, min(10, int(limit or 5))), "sort": ["date.created:desc"],
            "fields": {"include": ["title", "url_alias", "date.created", "source.shortname"]}}
    t0 = time.time()
    async with httpx.AsyncClient(timeout=SEARCH_TIMEOUT) as c:
        r = await c.post(RELIEFWEB_URL, params={"appname": app}, json=body)
        r.raise_for_status()
        data = r.json()
    out = []
    for it in data.get("data", []):
        f = it.get("fields", {})
        url = f.get("url_alias") or ""
        if not un_domains.url_allowed(url):
            continue
        out.append({"title": f.get("title", ""), "url": url, "domain": (urlsplit(url).hostname or ""),
                    "snippet": ", ".join(s.get("shortname", "") for s in f.get("source", []) if isinstance(s, dict)),
                    "published": (f.get("date") or {}).get("created", "")})
    logger.info("reliefweb query=%r results=%d latency_ms=%d", query, len(out), int((time.time() - t0) * 1000))
    return {"results": out}
