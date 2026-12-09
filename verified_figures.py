"""get_verified_figure: step 1 of the answer order.

Reads the same sourced constants the Dashboard renders (static/js/
unhcr-data.js and static/js/overlooked-facts.js), so the chat and the
Dashboard can never disagree. Nothing is computed or filled in here: each
hit carries its value, period, how it was derived, its caveat and its
sources exactly as written in those files.
"""
import json
import re
from pathlib import Path

STATIC = Path(__file__).parent / "static" / "js"
_DATA = {}


def _load_js(name, var):
    s = (STATIC / name).read_text(encoding="utf-8")
    j = s.index("{", s.index("window." + var))
    return json.JSONDecoder().raw_decode(s[j:])[0]


def _data():
    if not _DATA:
        _DATA["facts"] = _load_js("overlooked-facts.js", "OVERLOOKED_UN_FACTS")
        _DATA["gt"] = _load_js("unhcr-data.js", "UNHCR_GLOBAL_TRENDS")
    return _DATA


STOP = {"the", "a", "an", "of", "in", "at", "by", "for", "and", "or", "to", "how", "many", "much", "what", "is", "are",
        "was", "were", "people", "number", "end", "year", "un", "total", "figure", "latest"}


def _tokens(text):
    return {t for t in re.findall(r"[a-z0-9]+", (text or "").lower()) if t not in STOP and len(t) > 1}


def _entries():
    d = _data()
    out = []
    F = d["facts"]
    for f in F.get("facts", []):
        srcs = [dict(F["sources"][s], id=s) for s in f.get("sources", []) if s in F.get("sources", {})]
        text = " ".join(str(f.get(k, "")) for k in ("id", "label", "value", "detail", "insight", "agency"))
        out.append({"kind": "fact", "id": f.get("id"), "label": f.get("label"), "value": f.get("value"), "detail": f.get("detail"),
                    "period": f.get("period"), "derivation": f.get("derivation"), "caveat": f.get("caveat"),
                    "sources": srcs, "_t": _tokens(text)})
    gt = d["gt"]
    reports = {r.get("reporting_year"): r for r in gt.get("reports", [])}
    for m in gt.get("series", []):
        for year, v in sorted((m.get("values") or {}).items(), reverse=True):
            if not isinstance(v, dict) or v.get("derivation") == "unavailable" or v.get("display") is None:
                continue
            rep = reports.get(v.get("source_reporting_year")) or {}
            text = " ".join([m.get("metric_id", ""), m.get("label", ""), str(year), "unhcr global trends displaced"])
            out.append({"kind": "unhcr-global-trends", "id": f"{m.get('metric_id')}-{year}", "label": f"{m.get('label')}, end of {year}",
                        "value": v.get("display"), "detail": v.get("source_quote"), "period": f"End of {year}",
                        "derivation": v.get("derivation"), "caveat": rep.get("comparability_warning"),
                        "sources": [{"org": "UNHCR", "title": rep.get("title", ""), "url": rep.get("url", ""), "published": rep.get("publication_date", "")}] if rep else [],
                        "_t": _tokens(text) | {str(year)}})
    return out


def lookup(topic, limit=3):
    """The best-matching verified figures for a topic (up to `limit`)."""
    want = _tokens(topic)
    if not want:
        return []
    scored = []
    for e in _entries():
        score = len(want & e["_t"])
        years = {t for t in want if re.fullmatch(r"(19|20)\d\d", t)}
        if years and not (years & e["_t"]) and e["kind"] == "unhcr-global-trends":
            continue
        if score:
            scored.append((score, e))
    scored.sort(key=lambda x: -x[0])
    return [{k: v for k, v in e.items() if k != "_t"} for _, e in scored[:limit]]


def trim_sources(sources, topic, keep=2):
    """A trend figure can carry one source per year (13 for 2015-2025). Keep
    the ones for a year the question names, else the most recent ones, so the
    answer's receipts match what it actually used."""
    if len(sources) <= keep:
        return sources
    years = set(re.findall(r"\b(?:19|20)\d\d\b", topic or ""))
    if years:
        hit = [s for s in sources if any(y in (s.get("title", "") + " " + s.get("url", "")) for y in years)]
        if hit:
            return hit[:keep]
    return sorted(sources, key=lambda s: str(s.get("published", "")), reverse=True)[:keep]


# ---------- lane 0 (December 2026): a confident match answers with no model ----------
# Same token tables as lookup(), but matched against each figure's LABEL only
# (not its long detail text), and only when every word of the question that
# carries meaning is in that label. Anything wider (a range of years, a
# comparison, "why", a trend, a ranking) goes to the model.
_LANE0_BLOCK = re.compile(r"\b(between|since|trend|trends over|over time|compare|compared|comparison|versus|vs\.?|why|how has|changed?|"
                          r"differ\w*|breakdown|by country|each year|per year|history|which|where|who|list|top|rank\w*)\b")
_GENERIC = {"unhcr", "global", "world", "worldwide", "globally", "there", "currently", "now", "right", "today", "around",
            "altogether", "overall", "does", "do", "did", "has", "have", "had", "been", "be", "so", "far", "date",
            "approximately", "about", "roughly", "estimated", "estimate", "according", "site", "dashboard", "nations",
            "united", "as", "on", "it", "they", "this", "that", "were", "are", "is", "was", "official", "figure",
            "figures", "count", "counted", "tell", "me", "please", "can", "you", "give"}


def _label_keys(e):
    keys = _tokens(e.get("label")) | _tokens(str(e.get("id", "")).replace("-", " ").replace("_", " "))
    keys |= set(re.findall(r"(?:19|20)\d\d", str(e.get("period") or "")))
    if e.get("kind") == "unhcr-global-trends":
        keys |= {"global", "trends"}
    return keys


def _metric(e):
    return re.sub(r"-(?:19|20)\d\d$", "", str(e.get("id", ""))) if e.get("kind") == "unhcr-global-trends" else e.get("id")


def match(question):
    """(figure, previous year's figure or None) when one verified figure
    answers the question outright; None otherwise."""
    q = (question or "").lower()
    if _LANE0_BLOCK.search(q) or len(set(re.findall(r"\b(?:19|20)\d\d\b", q))) > 1:
        return None
    want = _tokens(question) - _GENERIC
    if len(want) < 2:
        return None
    entries = _entries()
    hits = [e for e in entries if want <= _label_keys(e)]
    if not hits or len({_metric(e) for e in hits}) != 1:
        return None
    hit = sorted(hits, key=lambda e: str(e.get("period") or ""), reverse=True)[0]
    prev = None
    if hit["kind"] == "unhcr-global-trends":
        y = re.findall(r"(?:19|20)\d\d", str(hit.get("id")))
        if y:
            prev = next((e for e in entries if e.get("id") == f"{_metric(hit)}-{int(y[-1]) - 1}"), None)
    out = {k: v for k, v in hit.items() if k != "_t"}
    out["sources"] = trim_sources(out["sources"], question)
    return out, ({k: v for k, v in prev.items() if k != "_t"} if prev else None)


def chartable(topic, hits):
    """The figure worth a chart from a tool call: the best hit, only when every
    word of the topic is in its label, and at least two (else no chart). So a
    country's question never gets a world figure's card."""
    want = _tokens(topic) - _GENERIC
    if len(want) < 2:
        return None
    return next((h for h in hits or [] if want <= _label_keys(h)), None)


async def get_verified_figure(topic=""):
    hits = lookup(topic)
    for h in hits:
        h["sources"] = trim_sources(h["sources"], topic)
    if not hits:
        return {"text": f"No verified Dashboard figure matches '{topic}'. Try the live data tools or the report library next.",
                "chart": None, "figures": []}
    lines = []
    for h in hits:
        src = "; ".join(f"{s.get('org', '')}: {s.get('title', '')} ({s.get('published', '')}) {s.get('url', '')}" for s in h["sources"])
        lines.append(f"- {h['label']}: {h['value']}" + (f" ({h['detail']})" if h.get("detail") else "") +
                     f". Period: {h.get('period') or 'not stated'}. Derivation: {h.get('derivation') or 'reported'}." +
                     (f" Caveat: {h['caveat']}" if h.get("caveat") else "") + f" Sources: {src}")
    return {"text": "Verified figures shown on this site's Dashboard (same sourced constants):\n" + "\n".join(lines),
            "chart": None, "figures": hits}
