# Gaze-tracking face images

This directory is where the avatar's gaze-tracking images go. The Chat tab's
avatar tracks your mouse and swaps to the matching pre-rendered face image,
instead of (or alongside) the simpler CSS 3D-tilt effect it falls back to
when these images aren't present.

## Where these come from

Generated with [face_looker](https://github.com/kylan02/face_looker) from a
single source photo:

```
python main.py --image "your-photo.jpeg" --out out --xmin -15 --xmax 15 --ymin -15 --ymax 15 --step 3 --skip-existing
```

This produces an 11x11 grid (121 images): X and Y each range from -15 to 15
in steps of 3, covering every combination.

## Naming convention (must match exactly)

```
gaze_px{X}_py{Y}_256.webp
```

- `{X}` and `{Y}` are the angle values: `-15, -12, -9, -6, -3, 0, 3, 6, 9, 12, 15`
- face_looker formats each angle as a Python float string before
  substituting characters, so there is always a trailing `p0` - including
  for zero and whole numbers. `-15` becomes `-15.0` becomes `m15.0` becomes
  `m15p0`. `0` becomes `0.0` becomes `0p0`. `12` becomes `12.0` becomes
  `12p0`. This was verified directly against a real generated asset set and
  its `index.csv` manifest - an earlier version of this file incorrectly
  said the `p0` suffix should be dropped, which never matches any real
  face_looker output.
- Examples: `gaze_pxm15p0_pym15p0_256.webp` (top-left extreme),
  `gaze_px0p0_py0p0_256.webp` (center/neutral), `gaze_px15p0_py15p0_256.webp`
  (bottom-right extreme)
- A real face_looker run can also skip a handful of exact grid cells and
  substitute nearby non-grid angles instead (e.g. `gaze_px5p0_py10p0_256.webp`
  rather than an exact step-3 value) - if that happens, the missing exact
  cell's image request 404s and the app falls back to whatever frame was
  already showing, same as any other missing frame.

## How to add them

Copy all 121 `.webp` files from your `face_looker` output folder straight
into this directory (`static/faces/`), keeping the exact filenames. No
renaming, no subfolders. Once they're here and deployed, the avatar starts
using them automatically - the JS in `static/index.html` builds the
filename from cursor position and requests it directly from `/static/faces/`.

If a specific file is missing (e.g. you only generated a partial grid), the
`<img onerror>` fallback reverts to the static placeholder image instead of
showing a broken image icon - it degrades gracefully, it doesn't require
all 121 to be present to avoid breaking the page.
