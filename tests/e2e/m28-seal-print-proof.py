"""Check the two downloaded print modes against a QR-only render of the same visitor."""
import hashlib
import json
import re
import sys
import zipfile

import pymupdf
from PIL import Image, ImageChops


def raster(page):
    pix = page.get_pixmap(matrix=pymupdf.Matrix(4, 4), alpha=False)
    return Image.frombytes("RGB", (pix.width, pix.height), pix.samples)


def actual_lines(doc):
    values = []
    for xref in range(1, doc.xref_length()):
        if doc.xref_is_stream(xref):
            for encoded in re.findall(rb"/ActualText\s*<([0-9a-fA-F]+)>", doc.xref_stream(xref)):
                raw = bytes.fromhex(encoded.decode("ascii"))
                values.append(raw.decode("utf-16") if raw.startswith(b"\xfe\xff") else raw.decode("ascii"))
    return values


source_path, base_path, print_path, archive_path, preset = sys.argv[1:]
rectangular = preset == "approved"
width, height = (126, 54) if rectangular else (110, 110)
labels = ("معتمد", "APPROVED") if rectangular else ("مدفوع", "PAID")
with zipfile.ZipFile(archive_path) as archive:
    members = [name for name in archive.namelist() if name.lower().endswith(".pdf")]
    assert len(members) == 1, members
    flat_bytes = archive.read(members[0])

with (pymupdf.open(source_path) as source, pymupdf.open(base_path) as baseline,
      pymupdf.open(print_path) as printed, pymupdf.open(stream=flat_bytes, filetype="pdf") as flat):
    assert len(source) == len(baseline) == len(printed) == len(flat) == 1
    src, base, page, member = source[0], baseline[0], printed[0], flat[0]
    assert not list(page.widgets() or []) and not list(member.widgets() or [])
    base_image, print_image, flat_image = raster(base), raster(page), raster(member)
    assert ImageChops.difference(print_image, flat_image).getbbox() is None, "flattened ZIP differs from merged PDF"
    observed = ImageChops.difference(print_image, base_image).getbbox()
    assert observed, "no seal appeared"
    w, h = src.rect.width, src.rect.height
    box = pymupdf.Rect(w - 9 - width, h - 9 - height, w - 9, h - 9)
    expected = (box * pymupdf.Matrix(4, 4)).irect
    assert all(abs(a - b) <= 5 for a, b in zip(observed, expected)), (observed, expected)
    assert (pymupdf.IRect(observed) & expected) == pymupdf.IRect(observed), (observed, expected)
    widgets = list(src.widgets())
    assert widgets
    for widget in widgets:
        assert (box & widget.rect).is_empty, (box, widget.field_name, widget.rect)
    # The lower left of this specimen is blank before printing. Verify that a
    # real QR is painted there and is byte-identical in every print variant.
    qr = (0, base_image.height - 4 * 85, 4 * 85, base_image.height)
    qr_pixels = base_image.crop(qr).convert("L")
    assert sum(qr_pixels.histogram()[:96]) > 1000
    assert ImageChops.difference(base_image.crop(qr), print_image.crop(qr)).getbbox() is None
    lines = actual_lines(printed)
    assert all(label in lines for label in labels), lines
    if not rectangular:
        assert any(re.fullmatch(r"[a-f0-9]{8}-[a-f0-9]{8}", text) for text in lines), lines
    assert all(label in actual_lines(flat) for label in labels)
    print(json.dumps({"scale": 4, "member": members[0], "sourceWidgetCount": len(widgets),
                      "sealBoxPixels": list(expected), "changedPixelsBounds": observed,
                      "zipPdfSha256": hashlib.sha256(flat_bytes).hexdigest(), "labels": labels,
                      "qrDarkPixels": sum(qr_pixels.histogram()[:96]), "zipMergedPixelDifferences": 0,
                      "outsideSealDifferences": 0, "widgetIntersections": 0}, ensure_ascii=False))
