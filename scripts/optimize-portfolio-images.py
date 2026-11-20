"""Resize and compress portfolio images into web-ready WebP files.

Spec: content/portfolio/image-sources.json. Each entry has
  out   : repo-relative output path (assets/portfolio/...webp)
  src   : "@ws/<repo>/<path>" (sibling repository in the GitHub workspace, read only)
          or a repo-relative path
  max   : maximum output width (default 1600)
  crop  : optional [left, top, right, bottom] as fractions 0..1 of the source
  animate: true to keep every frame of an animated GIF/WebP as an animated WebP (quality 70, no small variant)
  sequence: with animate, `src` is a glob of numbered still frames (e.g. seq-*.png) played at `fps` (default 12)
  frame : index of one frame to extract from an animated source as a still (reduced-motion fallback)
  compose: optional {"items": [src...], "bg": "#hex", "w": 1600, "h": 1000, "pad": 48, "gap": 28}
           lays portrait screenshots side by side on a plain background (real captures only)
Writes content/portfolio/image-manifest.json with intrinsic sizes for the page builder.

Sources are never modified. When a source is missing (public checkout), an existing output is
kept and its size recorded. Requires Pillow (HPND license); not needed to build pages.
"""
import argparse
import json
import sys
from pathlib import Path

from PIL import Image, ImageOps, ImageSequence

ROOT = Path(__file__).resolve().parents[1]
WORKSPACE = ROOT.parent
SPEC = ROOT / 'content/portfolio/image-sources.json'
MANIFEST = ROOT / 'content/portfolio/image-manifest.json'
SMALL_WIDTH = 760
QUALITY = 80


def resolve(src):
    if src.startswith('@ws/'):
        return WORKSPACE / src[4:]
    return ROOT / src


def open_rgb(path):
    image = Image.open(path)
    image = ImageOps.exif_transpose(image)
    if image.mode in ('P', 'LA'):
        image = image.convert('RGBA')
    if image.mode not in ('RGB', 'RGBA'):
        image = image.convert('RGB')
    return image


def compose(spec):
    w, h = spec.get('w', 1600), spec.get('h', 1000)
    pad, gap = spec.get('pad', 48), spec.get('gap', 28)
    canvas = Image.new('RGB', (w, h), spec.get('bg', '#ffffff'))
    tiles = [open_rgb(resolve(s)) for s in spec['items']]
    inner_h = h - pad * 2
    scaled = [t.resize((round(t.width * inner_h / t.height), inner_h), Image.LANCZOS) for t in tiles]
    total = sum(t.width for t in scaled) + gap * (len(scaled) - 1)
    if total > w - pad * 2:
        ratio = (w - pad * 2) / total
        scaled = [t.resize((max(1, round(t.width * ratio)), max(1, round(t.height * ratio))), Image.LANCZOS) for t in scaled]
        total = sum(t.width for t in scaled) + gap * (len(scaled) - 1)
    x = (w - total) // 2
    for t in scaled:
        y = (h - t.height) // 2
        canvas.paste(t, (x, y), t if t.mode == 'RGBA' else None)
        x += t.width + gap
    return canvas


def save(image, out, width):
    if image.width > width:
        image = image.resize((width, round(image.height * width / image.width)), Image.LANCZOS)
    out.parent.mkdir(parents=True, exist_ok=True)
    image.save(out, 'WEBP', quality=QUALITY, method=6)
    return image.size


def process(entry, force):
    out = ROOT / entry['out']
    small = out.with_name(out.stem + '-sm.webp')
    sources = entry['compose']['items'] if 'compose' in entry else [entry['src']]
    missing = [s for s in sources if not (entry.get('sequence') or resolve(s).is_file())]
    if missing or (out.is_file() and not force):
        if not out.is_file():
            raise FileNotFoundError(f'{entry["out"]}: missing source {missing[0]}')
        return describe(entry, out, small), False
    if entry.get('animate'):
        return animate(entry, out), True
    if 'compose' in entry:
        image = compose(entry['compose'])
    elif entry.get('frame') is not None:
        source = Image.open(resolve(entry['src']))
        source.seek(min(entry['frame'], getattr(source, 'n_frames', 1) - 1))
        image = source.convert('RGB')
    else:
        image = open_rgb(resolve(entry['src']))
        if entry.get('crop'):
            l, t, r, b = entry['crop']
            image = image.crop((round(l * image.width), round(t * image.height), round(r * image.width), round(b * image.height)))
    size = save(image, out, entry.get('max', 1600))
    if size[0] > SMALL_WIDTH + 200:
        save(image, small, SMALL_WIDTH)
    elif small.exists():
        small.unlink()
    return describe(entry, out, small), True


def animate(entry, out):
    width = entry.get('max', 960)
    frames, durations = [], []
    if entry.get('sequence'):
        pattern = entry['src'][4:] if entry['src'].startswith('@ws/') else entry['src']
        base = WORKSPACE if entry['src'].startswith('@ws/') else ROOT
        paths = sorted(base.glob(pattern))
        if not paths:
            raise FileNotFoundError(f'no frames for {entry["src"]}')
        for path in paths:
            rgb = Image.open(path).convert('RGB')
            if rgb.width > width:
                rgb = rgb.resize((width, round(rgb.height * width / rgb.width)), Image.LANCZOS)
            frames.append(rgb)
            durations.append(round(1000 / entry.get('fps', 12)))
        return save_animation(entry, out, frames, durations)
    source = Image.open(resolve(entry['src']))
    for frame in ImageSequence.Iterator(source):
        rgb = frame.convert('RGB')
        if rgb.width > width:
            rgb = rgb.resize((width, round(rgb.height * width / rgb.width)), Image.LANCZOS)
        frames.append(rgb)
        durations.append(frame.info.get('duration', source.info.get('duration', 83)) or 83)
    return save_animation(entry, out, frames, durations)


def save_animation(entry, out, frames, durations):
    out.parent.mkdir(parents=True, exist_ok=True)
    frames[0].save(out, 'WEBP', save_all=True, append_images=frames[1:], duration=durations, loop=0, quality=entry.get('quality', 70), method=4)
    small = out.with_name(out.stem + '-sm.webp')
    if small.exists():
        small.unlink()
    return describe(entry, out, small)


def describe(entry, out, small):
    with Image.open(out) as im:
        w, h = im.size
        frames = getattr(im, 'n_frames', 1)
    meta = {'w': w, 'h': h, **({'frames': frames} if frames > 1 else {}), 'bytes': out.stat().st_size, 'source': entry.get('src') or 'compose:' + ','.join(entry['compose']['items'])}
    if small.is_file():
        with Image.open(small) as im:
            meta['sm'] = small.relative_to(ROOT).as_posix()
            meta['smw'] = im.size[0]
    return meta


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--force', action='store_true', help='re-encode outputs that already exist')
    parser.add_argument('--only', help='substring filter on output path')
    args = parser.parse_args()
    spec = json.loads(SPEC.read_text(encoding='utf-8'))['images']
    old = json.loads(MANIFEST.read_text(encoding='utf-8'))['images'] if MANIFEST.is_file() else {}
    images, written, errors = {}, 0, []
    for entry in spec:
        if args.only and args.only not in entry['out']:
            if entry['out'] in old:
                images[entry['out']] = old[entry['out']]
            continue
        try:
            meta, changed = process(entry, args.force)
            images[entry['out']] = meta
            written += changed
        except Exception as exc:  # report every failure, keep going
            errors.append(f'{entry["out"]}: {exc}')
    MANIFEST.write_text(json.dumps({'note': 'Generated by scripts/optimize-portfolio-images.py. Do not edit.', 'images': dict(sorted(images.items()))}, ensure_ascii=False, indent=1) + '\n', encoding='utf-8', newline='\n')
    total = sum(m['bytes'] for m in images.values())
    print(f'{len(images)} images ({written} re-encoded), {total / 1048576:.1f} MiB total')
    if errors:
        print('\n'.join(errors), file=sys.stderr)
        sys.exit(1)


if __name__ == '__main__':
    main()
