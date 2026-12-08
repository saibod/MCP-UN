"""The official UN domains the web tools may reach (Part A3).

One plain list, so Saber can edit it. A host passes if it equals a root or
ends with "." + root, after lower-casing it and removing any port. IP
addresses, user-info tricks (user@host) and plain-HTTP URLs are refused.
The World Bank, the IMF and think tanks are deliberately not here.
"""
import ipaddress
from urllib.parse import urlsplit

# (root domain, agency key). un.org covers news.un.org, press.un.org,
# digitallibrary.un.org, sdgs.un.org, unstats.un.org, data.un.org,
# peacekeeping.un.org, unsdg.un.org and the rest.
UN_ROOTS = [
    ("un.org", "un"),
    ("undocs.org", "un"),
    ("unhcr.org", "unhcr"),
    ("unops.org", "unops"),
    ("unicef.org", "unicef"),
    ("who.int", "who"),
    ("unep.org", "unep"),
    ("unfpa.org", "unfpa"),
    ("wfp.org", "wfp"),
    ("unocha.org", "ocha"),
    ("reliefweb.int", "ocha"),
    ("undp.org", "undp"),
    ("unrwa.org", "unrwa"),
    ("iom.int", "iom"),
    ("ilo.org", "ilo"),
    ("fao.org", "fao"),
    ("unesco.org", "unesco"),
    ("ohchr.org", "ohchr"),
    ("unwomen.org", "unwomen"),
    ("unaids.org", "unaids"),
    ("unodc.org", "unodc"),
    ("unctad.org", "unctad"),
    ("unido.org", "unido"),
    ("unhabitat.org", "unhabitat"),
    ("undrr.org", "undrr"),
    ("ifad.org", "ifad"),
    ("itu.int", "itu"),
    ("wmo.int", "wmo"),
    ("iaea.org", "iaea"),
    ("unv.org", "unv"),
    ("unicc.org", "unicc"),
]


def roots(agency=None):
    """The roots for one agency key (e.g. "unicef"), or all of them."""
    a = (agency or "").strip().lower()
    out = [r for r, k in UN_ROOTS if not a or k == a]
    return out


def agency_of(host):
    host = _clean_host(host)
    for r, k in UN_ROOTS:
        if host == r or host.endswith("." + r):
            return k
    return None


def _clean_host(host):
    h = (host or "").strip().lower().rstrip(".")
    if h.startswith("[") or ":" in h.split("]")[-1]:
        h = h.split("]")[-1] if h.startswith("[") else h.rsplit(":", 1)[0]
    return h


def _is_ip(host):
    try:
        ipaddress.ip_address(host.strip("[]"))
        return True
    except ValueError:
        return False


def host_allowed(host, agency=None):
    """True if the host is an allowlisted UN host (optionally of one agency)."""
    h = _clean_host(host)
    if not h or _is_ip(h) or "@" in h:
        return False
    return any(h == r or h.endswith("." + r) for r in roots(agency))


def url_allowed(url, agency=None):
    """True only for https URLs on an allowlisted host, with no user-info and
    no IP address. Redirects must be re-checked with this on every hop."""
    try:
        parts = urlsplit((url or "").strip())
    except ValueError:
        return False
    if parts.scheme.lower() != "https":
        return False
    if "@" in parts.netloc:  # user:pass@host, or the unhcr.org@evil.com trick
        return False
    host = parts.hostname or ""
    if not host or _is_ip(host):
        return False
    return host_allowed(host, agency)
