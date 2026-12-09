"""Chart specs for the chat (December 2026): one format, five types, drawn by
static/js/chat-charts.js.

Every spec is built here, in Python, from a tool's own data. The model never
writes a chart and can never put a value in one.

    {"type": "stat" | "bar" | "line" | "stacked" | "share",
     "title": str, "unit": str, "source": {"title", "url", "date"},
     "values": ...,            # see each builder
     "note": str (optional),   # a caveat shown under the chart
     "labels": [...], "datasets": [...]}   # the old shape, kept for back-compat

values by type:
    stat     [{"label", "display", "value", "year"}]  (+ "delta": {"display", "label"})
    bar      [{"label", "value"}]                     sorted, at most 10
    line     [{"label", "points": [{"x", "y", "provisional"}]}]   one item per series
    stacked  [{"label": x, "parts": [{"label", "value"}]}]       one item per bar
    share    [{"label", "value"}]   value is a percentage (0-100); the first is the share shown
"""
import re

TYPES = ("stat", "bar", "line", "stacked", "share")
MAX_BARS = 10


def source(title, url, date=None):
    return {"title": title or url or "", "url": url or "", "date": date or ""}


def _spec(kind, title, unit, src, values, labels, datasets, note=None):
    s = {"type": kind, "title": title or "", "unit": unit or "", "source": src or source("", ""), "values": values,
         "labels": labels, "datasets": datasets}
    if note:
        s["note"] = note
    return s


def stat(title, display, label="", value=None, year="", unit="", src=None, delta=None, note=None):
    v = {"label": label or title, "display": str(display), "value": value, "year": str(year or "")}
    s = _spec("stat", title, unit, src, [v], [v["label"]], [{"label": title, "data": [value if value is not None else str(display)]}], note)
    if delta:
        s["delta"] = delta
    return s


def bar(title, items, unit="", src=None, note=None):
    items = sorted(((str(k), v) for k, v in items if isinstance(v, (int, float))), key=lambda kv: -kv[1])[:MAX_BARS]
    vals = [{"label": k, "value": v} for k, v in items]
    return _spec("bar", title, unit, src, vals, [k for k, _ in items], [{"label": unit or title, "data": [v for _, v in items]}], note)


def line(title, series, unit="", src=None, note=None):
    """series: {label: [(x, y, provisional?), ...]}"""
    vals, xs = [], []
    for label, pts in series.items():
        clean = [{"x": str(p[0]), "y": p[1], "provisional": bool(p[2]) if len(p) > 2 else False} for p in pts if isinstance(p[1], (int, float))]
        clean.sort(key=lambda p: p["x"])
        vals.append({"label": label, "points": clean})
        xs += [p["x"] for p in clean]
    labels = sorted(set(xs))
    datasets = [{"label": v["label"], "data": [next((p["y"] for p in v["points"] if p["x"] == x), None) for x in labels]} for v in vals]
    return _spec("line", title, unit, src, vals, labels, datasets, note)


def stacked(title, xs, parts, unit="", src=None, note=None):
    """xs: the bars (years); parts: {part label: [value per x]}"""
    vals = [{"label": str(x), "parts": [{"label": p, "value": parts[p][i]} for p in parts]} for i, x in enumerate(xs)]
    return _spec("stacked", title, unit, src, vals, [str(x) for x in xs], [{"label": p, "data": list(v)} for p, v in parts.items()], note)


def share(title, percent, label="", src=None, rest_label="Others", note=None):
    p = max(0.0, min(100.0, float(percent)))
    vals = [{"label": label or title, "value": p}, {"label": rest_label, "value": round(100 - p, 4)}]
    return _spec("share", title, "%", src, vals, [v["label"] for v in vals], [{"label": "%", "data": [v["value"] for v in vals]}], note)


_SCALE = {"k": 1e3, "thousand": 1e3, "m": 1e6, "million": 1e6, "b": 1e9, "billion": 1e9, "t": 1e12, "trillion": 1e12}


def parse_display(display):
    """'117.8M' -> 117800000.0; '≈36.8M' -> 36800000.0; 'US$2.7B' -> 2.7e9;
    '58%' -> ('percent', 58.0). Anything else (ranges, lists, '1 in 70') -> None."""
    s = str(display or "").strip()
    m = re.fullmatch(r"(\d+(?:\.\d+)?)\s*%", s)
    if m:
        return ("percent", float(m.group(1)))
    m = re.fullmatch(r"[≈~]?\s*(?:US\$|\$)?\s*(\d{1,3}(?:,\d{3})*(?:\.\d+)?)\s*(k|m|b|t|thousand|million|billion|trillion)?\+?", s, re.IGNORECASE)
    if not m:
        return None
    n = float(m.group(1).replace(",", ""))
    return n * _SCALE.get((m.group(2) or "").lower(), 1)


def _short(n):
    for div, suf in ((1e9, "B"), (1e6, "M"), (1e3, "K")):
        if abs(n) >= div:
            return f"{n / div:.1f}".rstrip("0").rstrip(".") + suf
    return f"{n:,.0f}"


def from_verified(hit, previous=None):
    """The specs for one verified figure: a stat, plus a 100-dot share for a
    percentage. `previous` is the same metric's previous year (Global Trends
    series), for the 'vs previous year' delta, marked as calculated."""
    srcs = hit.get("sources") or []
    s0 = srcs[0] if srcs else {}
    src = source(s0.get("title"), s0.get("url"), s0.get("published"))
    year = (re.findall(r"(?:19|20)\d\d", str(hit.get("period") or "")) or [""])[-1]
    parsed = parse_display(hit.get("value"))
    value = parsed[1] if isinstance(parsed, tuple) else parsed
    delta = None
    if previous is not None and isinstance(parsed, float):
        pv = parse_display(previous.get("value"))
        if isinstance(pv, float):
            d = parsed - pv
            py = (re.findall(r"(?:19|20)\d\d", str(previous.get("period") or "")) or [""])[-1]
            delta = {"value": d, "display": ("+" if d > 0 else "−" if d < 0 else "±") + _short(abs(d)),
                     "label": f"vs end of {py} (calculated)" if py else "vs previous year (calculated)"}
    out = [stat(hit.get("label") or "", hit.get("value"), label=hit.get("label") or "", value=value, year=year,
                unit="%" if isinstance(parsed, tuple) else "", src=src, delta=delta)]
    if isinstance(parsed, tuple):
        out.append(share(hit.get("label") or "", parsed[1], label=hit.get("label") or "", src=src))
    return out


# The UNHCR and UNOPS tools still build the old {type, labels, datasets}
# chart; each is mapped to its type here.
TOOL_TYPES = {
    "get_refugee_population": "stacked",
    "get_asylum_applications": "line",
    "get_asylum_decisions": "line",
    "get_durable_solutions": "line",
    "get_demographics": "bar",
    "get_top_hosting_countries": "bar",
    "get_top_origin_countries": "bar",
    "get_unops_projects": "bar",
    "get_unops_top_countries": "bar",
}
NOTES = {
    "get_refugee_population": "Categories are reported separately: the height of a bar is not a total of displaced people.",
}
UNITS = {"get_unops_projects": "projects", "get_unops_top_countries": "projects", "get_demographics": "people"}


def from_tool(fn, chart, src):
    """Maps a tool's old-shape chart to a spec of the right type."""
    if not chart or not chart.get("labels"):
        return None
    kind = TOOL_TYPES.get(fn, "bar")
    labels, datasets, title = chart["labels"], chart.get("datasets") or [], chart.get("title", "")
    unit = UNITS.get(fn, "people")
    if kind == "line" and len(labels) < 2:
        kind = "bar" if len(datasets) == 1 else "stacked"
    if kind == "bar" and len(datasets) > 1:
        kind = "stacked"
    if kind == "bar":
        ds = datasets[0]["data"] if datasets else []
        return bar(title, list(zip(labels, ds)), unit, src, NOTES.get(fn))
    if kind == "line":
        return line(title, {d["label"]: [(x, y) for x, y in zip(labels, d["data"])] for d in datasets}, unit, src, NOTES.get(fn))
    return stacked(title, labels, {d["label"]: list(d["data"]) for d in datasets}, unit, src, NOTES.get(fn))


def validate(spec):
    """True when a spec has everything the renderer needs."""
    if not isinstance(spec, dict) or spec.get("type") not in TYPES:
        return False
    if not spec.get("title") or not isinstance(spec.get("source"), dict) or "values" not in spec:
        return False
    v = spec["values"]
    return isinstance(v, list) and len(v) > 0
