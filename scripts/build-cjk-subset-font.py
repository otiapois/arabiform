#!/usr/bin/env python3
"""Build the OFL-licensed static Simplified Chinese font for commercial PDFs."""

import argparse
import hashlib
import io
from pathlib import Path

import fontTools
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont


SOURCE_SHA256 = "763146584cf0710223441356b4395e279021b0806c196614377a7a0174ae074a"
FONTTOOLS_VERSION = "4.61.1"
MAX_FONT_BYTES = 1_500_000
OUTPUT = Path(__file__).resolve().parents[1] / "public/fonts/NotoSansSC-Subset-Regular.ttf"

PUNCTUATION = (
    "¥￥€£¢·‐–—―‘’“”…‰℃×÷±−"
    "　、。〈〉《》「」『』【】〔〕"
    "！＂＃＄％＆＇（）＊＋，－．／０１２３４５６７８９：；＜＝＞？＠"
    "ＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰＱＲＳＴＵＶＷＸＹＺ［＼］＾＿｀"
    "ａｂｃｄｅｆｇｈｉｊｋｌｍｎｏｐｑｒｓｔｕｖｗｘｙｚ｛｜｝～"
)
FINANCIAL = "零壹贰叁肆伍陆柒捌玖拾佰仟万亿元角分整正圆"
# Common surnames and given-name characters that can appear in commercial records.
NAMES = "邱荀邵翟龚邝巫邬郝覃鄢阮靳隋祁冉芮闫闵蔺滕臧钦鞠佟郅倪樊喻璟珺琦璇炜宸祺彧澍懿晗昱奕钰梓"


def business_characters():
    # GB2312 Level 1 is 3,755 ideographs at B0A1 through D7F9, in 94-column rows.
    han = {
        bytes((lead, trail)).decode("gb2312")
        for lead in range(0xB0, 0xD8)
        for trail in range(0xA1, 0xFA if lead == 0xD7 else 0xFF)
    }
    return han | set(map(chr, range(0x20, 0x7F))) | set(PUNCTUATION + FINANCIAL + NAMES)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=Path(r"C:\Windows\Fonts\NotoSansSC-VF.ttf"))
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()

    if fontTools.__version__ != FONTTOOLS_VERSION:
        parser.error(f"fontTools {FONTTOOLS_VERSION} is required for byte-identical builds.")
    source = args.source.read_bytes()
    if hashlib.sha256(source).hexdigest() != SOURCE_SHA256:
        parser.error(f"{args.source} must have SHA-256 {SOURCE_SHA256}.")

    font = TTFont(io.BytesIO(source), recalcTimestamp=False)
    instantiateVariableFont(font, {"wght": 400}, inplace=True, static=True)

    options = subset.Options()
    options.hinting = False
    options.layout_features = []
    options.drop_tables += ["BASE", "GDEF", "GPOS", "GSUB", "STAT"]
    options.name_IDs = [0, 5, 8, 9, 11, 13, 14]
    options.notdef_outline = True
    options.ignore_missing_unicodes = False
    subsetter = subset.Subsetter(options=options)
    chars = business_characters()
    subsetter.populate(unicodes=map(ord, chars))
    subsetter.subset(font)
    cmap = font.getBestCmap()
    # pdf-lib's ToUnicode CMap can assign only one code point to each glyph ID.
    if len(set(cmap.values())) != len(cmap):
        parser.error("The subset maps multiple code points to the same glyph.")

    # Distinguish the derivative while preserving the source attribution and license records.
    for name_id, name in {
        1: "ArabiForm CJK",
        2: "Regular",
        3: "ArabiFormCJK-Regular",
        4: "ArabiForm CJK Regular",
        6: "ArabiFormCJK-Regular",
    }.items():
        font["name"].setName(name, name_id, 3, 1, 0x409)

    output = io.BytesIO()
    font.save(output)
    data = output.getvalue()
    if len(data) > MAX_FONT_BYTES:
        parser.error(f"Generated {len(data):,} bytes, exceeding the {MAX_FONT_BYTES:,}-byte limit.")
    args.output.write_bytes(data)
    print(f"{args.output}: {len(chars):,} code points, {len(data):,} bytes, SHA-256 {hashlib.sha256(data).hexdigest()}")


if __name__ == "__main__":
    main()
