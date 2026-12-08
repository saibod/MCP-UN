"""Round 5: contrast of the theme tokens, light and dark (WCAG 2 ratios).

Reads both palettes from static/index.html and prints a table. Text needs
4.5:1, large text and chart or data marks 3:1. Exits 1 if a pair fails.
    python3 tests/contrast_tokens.py
"""
import pathlib, re, sys

HTML = (pathlib.Path(__file__).resolve().parents[1] / "static/index.html").read_text()


def block(start):
    a = HTML.index(start); b = HTML.index("\n}", a)
    return dict(re.findall(r"(--[\w-]+)\s*:\s*([^;]+);", HTML[a:b]))


DARK = block(":root {")
LIGHT = {**DARK, **block(':root[data-theme="light"] {')}


def rgb(v, pal):
    v = v.strip()
    m = re.match(r"var\((--[\w-]+)\)", v)
    if m: return rgb(pal[m.group(1)], pal)
    if v.startswith("#"):
        h = v[1:]
        if len(h) == 3: h = "".join(c * 2 for c in h)
        return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
    raise ValueError(v)


def lum(c):
    def ch(x):
        x /= 255
        return x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4
    r, g, b = (ch(x) for x in c)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def ratio(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


TEXT = ["--text", "--text-secondary", "--muted", "--accent-text", "--danger-text", "--good-text", "--un-blue"]
MARKS = ["--un-blue", "--data-1", "--data-2", "--data-3"] + [f"--chart-{i}" for i in range(1, 8)]
ok = True
print(f"{'theme':<6}{'colour':<18}{'on':<9}{'ratio':>7}  need  result")
for name, pal in (("dark", DARK), ("light", LIGHT)):
    for bg in ("--bg", "--panel"):
        for fg, need in [(t, 4.5) for t in TEXT] + [(m, 3.0) for m in MARKS if m not in TEXT]:
            r = ratio(rgb(pal[fg], pal), rgb(pal[bg], pal))
            good = r >= need
            ok &= good
            print(f"{name:<6}{fg:<18}{bg:<9}{r:>7.2f}  {need:>4}  {'PASS' if good else 'FAIL'}")
print("\nall pairs pass" if ok else "\nsome pairs fail")
sys.exit(0 if ok else 1)
