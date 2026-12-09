"""Build the picture atlas for the pixel city on the home page.

Each work's own still is cropped and reduced to pixel pictures with a small
palette: 60x32 for the plain directory of links and 44x24 for the sign on the
work's building. Names and the notices on the building sites are set as one-bit
text in the site's Pretendard font. The cinema sign is drawn here instead of
using a video thumbnail.

    python -P scripts/build-pixel-city-art.py            # writes the atlas
    python -P scripts/build-pixel-city-art.py --review   # also writes an enlarged sheet

Rows are 34 pixels apart and follow the order of the work links in index.html.
A row holds the large picture at x=0, the sign picture at x=64 and the name, one
or two 12-pixel lines, at x=112. The site notices follow the last row, 26 pixels
apart, at x=0.
"""
from pathlib import Path
import sys

from PIL import Image, ImageDraw, ImageEnhance, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets/studio/pixel-city/billboards.png"
FONT = ROOT / "assets/fonts/pretendard/PretendardVariable.woff2"
FACE = (60, 32)
ROW = 34
SIGN = (44, 24)
SIGN_X = 64
NAME_X = 112
NAME_FIT = 66  # the widest a name plate may be
LINE = 12
NOTICE_ROW = 26
NOTICE_FIT = 46  # the width of a notice board's panel
NOTICES = ("개발 중", "다음 작품 준비 중", "분양 예정")
SHEET_WIDTH = 256

# (label, source still, crop box in source pixels, palette size, gamma)
WORKS = [
    ("PLC Simulation", "Industry/media/plc-cell.webp", (110, 110, 710, 430), 16, .62),
    ("IIoT Gateway", "Industry/media/gateway-channel.webp", (340, 140, 640, 300), 12, 1.25),
    ("ForgeTwin", "Industry/media/assembly-floor.webp", (150, 80, 1050, 560), 18, .9),
    ("OEE Analyzer", "Industry/media/oee-viewer.webp", (30, 60, 380, 247), 14, 1.2),
    ("DataNexus Analytics", "Industry/media/data-observe.webp", (30, 115, 300, 259), 12, 1.3),
    ("Industrial AI Assistant", "Industry/media/assistant-query.webp", (20, 30, 792, 442), 14, 1.15),
    ("Industrial AssetHub", "Industry/media/asset-studio.webp", (180, 315, 500, 486), 12, 1.25),
    ("소리빛", "TeamProject/media/soribit-film-logo.webp", (0, 29, 600, 349), 10, 1),
    ("Smart Grow", "TeamProject/media/farm-visual.webp", (0, 0, 514, 274), 20, 1),
    ("도깨비 펀치", "Game/media/fighter-01.webp", (40, 40, 480, 275), 22, .95),
    ("도깨비 펀치 AOS", "Game/media/aos-gate.webp", (290, 60, 860, 364), 20, .95),
    ("리듬 서울", "Game/media/rhythm-stage.webp", (560, 43, 1150, 358), 24, .95),
    ("윷놀이 연대기", "Game/media/yut-harin.webp", (0, 20, 473, 272), 24, 1),
    ("CYBERMENTICS", "Game/media/cyber-mantis.webp", (0, 0, 1031, 550), 18, .7),
    ("RAK 영상관", None, None, 0, 1),
]

LETTERS = {
    "R": ("11110", "10001", "10001", "11110", "10100", "10010", "10001"),
    "A": ("01110", "10001", "10001", "11111", "10001", "10001", "10001"),
    "K": ("10001", "10010", "10100", "11000", "10100", "10010", "10001"),
}


def picture(source, box, colours, gamma, size=FACE):
    still = Image.open(ROOT / source).convert("RGB").crop(box)
    small = ImageOps.autocontrast(still.resize(size, Image.LANCZOS), cutoff=1, preserve_tone=True)
    small = small.point([round(255 * (value / 255) ** gamma) for value in range(256)] * 3)
    small = ImageEnhance.Contrast(small).enhance(1.1)
    small = ImageEnhance.Color(small).enhance(1.3)
    return small.quantize(colors=colours, method=Image.MEDIANCUT, dither=Image.NONE).convert("RGB")


def cinema_sign():
    """A marquee with chasing bulbs, a play mark and the channel's initials."""
    sign = Image.new("RGB", FACE, "#3a1020")
    draw = ImageDraw.Draw(sign)
    for y in range(3, 29):  # curtain folds
        for x in range(2, 58):
            if (x // 3) % 2:
                sign.putpixel((x, y), (0x52, 0x16, 0x2a))
    draw.rectangle((2, 3, 57, 28), outline="#f6c744")
    for x in range(0, 60, 3):  # bulbs
        sign.putpixel((x, 0), (0xff, 0xe9, 0xa8))
        sign.putpixel((x + 1, 31), (0xff, 0xe9, 0xa8))
    for y in range(1, 31, 3):
        sign.putpixel((0, y), (0xff, 0xe9, 0xa8))
        sign.putpixel((59, y + 1), (0xff, 0xe9, 0xa8))
    draw.ellipse((5, 8, 20, 23), fill="#f6c744", outline="#fff3c4")
    draw.polygon(((10, 11), (10, 20), (17, 15)), fill="#3a1020")
    x = 24
    for letter in "RAK":
        for row, bits in enumerate(LETTERS[letter]):
            for column, bit in enumerate(bits):
                if bit == "1":
                    draw.rectangle((x + column * 2, 9 + row * 2, x + column * 2 + 1, 10 + row * 2), fill="#fff6dc")
                    sign.putpixel((x + column * 2 + 1, 10 + row * 2), (0xf6, 0xc7, 0x44))
        x += 11
    return sign


def label(text, fit):
    """One-bit text, white on clear, in at most two centred lines no wider than fit.
    A single word that is still too wide is set a size smaller."""
    probe = ImageDraw.Draw(Image.new("1", (4, 4)))
    for size in (10, 9, 8):
        font = ImageFont.truetype(str(FONT), size)
        font.set_variation_by_axes([700])
        words, lines = text.split(" "), [text]
        if probe.textlength(text, font=font) > fit and len(words) > 1:
            cuts = [(" ".join(words[:n]), " ".join(words[n:])) for n in range(1, len(words))]
            lines = list(min(cuts, key=lambda pair: max(probe.textlength(part, font=font) for part in pair)))
        if max(probe.textlength(line, font=font) for line in lines) <= fit:
            break
    strips = []
    for line in lines:
        strip = Image.new("1", (int(probe.textlength(line, font=font)) + 4, LINE), 0)
        ImageDraw.Draw(strip).text((1, 0), line, font=font, fill=1)
        box = strip.getbbox()
        strips.append(strip.crop((box[0], 0, box[2], LINE)))
    width = max(strip.width for strip in strips)
    mask = Image.new("1", (width, LINE * len(strips)), 0)
    for row, strip in enumerate(strips):
        mask.paste(strip, ((width - strip.width) // 2, row * LINE))
    rgba = Image.new("RGBA", mask.size, (0, 0, 0, 0))
    rgba.paste(Image.new("RGBA", mask.size, (255, 255, 255, 255)), (0, 0), mask)
    return rgba


def build():
    sheet = Image.new("RGBA", (SHEET_WIDTH, ROW * len(WORKS) + NOTICE_ROW * len(NOTICES)), (0, 0, 0, 0))
    for index, (text, source, box, colours, gamma) in enumerate(WORKS):
        if source:
            sheet.paste(picture(source, box, colours, gamma), (0, index * ROW))
            sheet.paste(picture(source, box, max(8, colours - 4), gamma, SIGN), (SIGN_X, index * ROW))
        else:
            face = cinema_sign()
            sheet.paste(face, (0, index * ROW))
            sheet.paste(face.resize(SIGN, Image.NEAREST), (SIGN_X, index * ROW))
        name = label(text, NAME_FIT)
        sheet.paste(name, (NAME_X, index * ROW))
    for row, text in enumerate(NOTICES):
        sheet.paste(label(text, NOTICE_FIT), (0, ROW * len(WORKS) + row * NOTICE_ROW))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(OUT, optimize=True)
    return sheet


if __name__ == "__main__":
    atlas = build()
    print(f"{OUT.relative_to(ROOT)} {atlas.size[0]}x{atlas.size[1]}")
    if "--review" in sys.argv:
        review = ROOT / ".local-preview/city-home/billboards-review.png"
        review.parent.mkdir(parents=True, exist_ok=True)
        backdrop = Image.new("RGBA", atlas.size, (16, 24, 34, 255))
        backdrop.alpha_composite(atlas)
        backdrop.resize((atlas.size[0] * 4, atlas.size[1] * 4), Image.NEAREST).save(review)
        print(review.relative_to(ROOT))
