"""Independent 4x visual and widget-value verifier for local generated PDF files."""

import argparse
from collections import Counter
import csv
from decimal import Decimal, ROUND_HALF_UP
import hashlib
import json
import math
import os
from pathlib import Path
import re
import sys
from zipfile import ZipFile

import fitz


SCALE = fitz.Matrix(4, 4)
CHANNELS = 3
TEXT_LAYER = re.compile(rb"/Tx BMC\r?\n.*?(?=\r?\nQ(?:\r?\n|$))", re.S)
COVER_SPAN = re.compile(rb"/Span << /ActualText <([0-9A-F]+)> >> BDC\n(.*?)\nEMC", re.S)
DARK_PIXELS = bytes(1 if value < 128 else 0 for value in range(256))


def render(page, annots=True):
    pix = page.get_pixmap(matrix=SCALE, colorspace=fitz.csRGB, alpha=False, annots=annots)
    return pix.width, pix.height, pix.samples


def assert_same_outside(before, after, boxes, label):
    width, height, old = before
    assert (width, height) == after[:2], label
    new = after[2]
    for y in range(height):
        left_end = 0
        row = y * width * CHANNELS
        for left, _, right, _ in sorted(box for box in boxes if box[1] <= y < box[3]):
            if left > left_end:
                start, end = row + left_end * CHANNELS, row + left * CHANNELS
                assert old[start:end] == new[start:end], f"{label}: changed pixels outside mapped rects, y={y}"
            left_end = max(left_end, right)
        start, end = row + left_end * CHANNELS, row + width * CHANNELS
        assert old[start:end] == new[start:end], f"{label}: changed pixels outside mapped rects, y={y}"


def ink_bounds(blank, filled, box):
    width = filled[0]
    old, new = blank[2], filled[2]
    left, top, right, bottom = box
    output = [right, bottom, left, top]
    amount = 0
    for y in range(top, bottom):
        start = (y * width + left) * CHANNELS
        end = (y * width + right) * CHANNELS
        if old[start:end] == new[start:end]:
            continue
        for x in range(left, right):
            index = (y * width + x) * CHANNELS
            if old[index:index + CHANNELS] != new[index:index + CHANNELS]:
                output = [min(output[0], x), min(output[1], y), max(output[2], x + 1), max(output[3], y + 1)]
                amount += 1
    return output, amount


def appearance_xref(document, widget):
    kind, raw = document.xref_get_key(widget.xref, "AP/N")
    assert kind == "xref", f"{widget.field_name}: no normal appearance reference"
    return int(raw.split()[0])


def check_alignment(spec, document, widget, page, bounds, box, label, authored=False):
    kind, value = document.xref_get_key(widget.xref, "MK/R")
    widget_rotation = int(value) if kind == "int" else 0
    direction = (page.rotation - widget_rotation) % 360
    axis = 1 if direction % 180 else 0
    start, end = bounds[axis] - box[axis], box[axis + 2] - bounds[axis + 2]
    if direction >= 180:
        start, end = end, start
    if spec["anchor"] == "center":
        assert abs(start - end) <= 3, (label, widget.field_name, start, end)
    else:
        near, far = (start, end) if spec["anchor"] == "ltr" else (end, start)
        if spec["mode"] == "auto" or authored:
            assert near + 10 < far, (label, widget.field_name, start, end)
        else:
            kind, raw_width = document.xref_get_key(widget.xref, "BS/W")
            if kind in ("int", "float"):
                border_width = float(raw_width)
            else:
                kind, border = document.xref_get_key(widget.xref, "Border")
                parts = border.strip("[] ").split(maxsplit=3) if kind == "array" else []
                border_width = float(parts[2]) if len(parts) >= 3 else 0
            expected = 4 * (1.6 + max(0, border_width))
            assert abs(near - expected) <= 3 and near + 10 < far, (label, widget.field_name, near, expected, far)
    return {"alignmentMode": spec["mode"], "alignmentAnchor": spec["anchor"], "logicalHorizontalInsetsAt4x": [start, end]}


def check_designer(proof, directory, authored, filled, label):
    with fitz.open(directory / proof["source"]) as flat:
        assert len(flat) == len(authored) == len(filled) == 1
        source, template, completed = flat[0], authored[0], filled[0]
        assert not list(source.widgets()), label
        assert source.rotation == template.rotation == completed.rotation == proof["rotation"], label
        assert render(source, False) == render(template, False) == render(completed, False), (
            label, "source graphics changed without annotations"
        )
        allowed = []
        widgets = list(template.widgets())
        assert {widget.field_name for widget in widgets} == set(proof["rects"]), label
        seen = Counter()
        for widget in widgets:
            mapped = widget.rect * template.rotation_matrix
            actual = [mapped.x0 / template.rect.width, mapped.y0 / template.rect.height,
                      mapped.width / template.rect.width, mapped.height / template.rect.height]
            expected = proof["rects"][widget.field_name]
            if isinstance(expected[0], list):
                expected = expected[seen[widget.field_name]]
            seen[widget.field_name] += 1
            assert all(abs(a - b) < 1e-5 for a, b in zip(actual, expected, strict=True)), (label, actual, expected)
            allowed.append(tuple((mapped * SCALE).irect))
            assert authored.xref_get_key(widget.xref, "MK/R") == ("int", str(template.rotation)), label
            if widget.field_type in (fitz.PDF_WIDGET_TYPE_CHECKBOX, fitz.PDF_WIDGET_TYPE_RADIOBUTTON):
                assert authored.xref_get_key(widget.xref, "AS") == ("name", "/Off"), label
            else:
                assert widget.field_type in (fitz.PDF_WIDGET_TYPE_TEXT, fitz.PDF_WIDGET_TYPE_COMBOBOX) and not widget.field_value, label
        for field, expected in proof["rects"].items():
            assert seen[field] == (len(expected) if isinstance(expected[0], list) else 1), label
        before = render(source)
        assert_same_outside(before, render(template), allowed, f"{label} blank authoring")
        assert_same_outside(before, render(completed), allowed, f"{label} filled authoring")
    return {"rotation": proof["rotation"], "originalPageGraphicsIdentical": True, "viewportRectsMatch": True,
            "outsideOriginalFieldRectsChangedPixels": 0}


def check_case(case, directory):
    before_path, after_path = (directory / case[key] for key in ("before", "after"))
    expected = case["values"]
    checkboxes = case.get("checkboxes", {})
    dropdowns = case.get("dropdowns", {})
    radios = case.get("radios", {})
    alignments = case.get("alignments", {})
    rule_applied = case.get("ruleApplied")
    label = case.get("label", after_path.name)
    seen = Counter()
    results = []
    designer = None
    if case.get("customFont"):
        fitz.TOOLS.mupdf_warnings(reset=True)
    with fitz.open(before_path) as original, fitz.open(after_path) as filled, fitz.open(after_path) as no_text:
        assert len(original) == len(filled), label
        if case.get("designer"):
            designer = check_designer(case["designer"], directory, original, filled, label)
        edited = set()
        for page in filled:
            for widget in page.widgets():
                if widget.field_name not in expected or widget.field_name in checkboxes or widget.field_name in radios:
                    continue
                xref = appearance_xref(filled, widget)
                if xref in edited:
                    continue
                contents = filled.xref_stream(xref)
                clean, replacement_count = TEXT_LAYER.subn(b"", contents, count=1)
                assert replacement_count == 1, f"{label}: {widget.field_name} has no separable text appearance"
                no_text.update_stream(xref, clean)
                edited.add(xref)
        # Reopen to ensure MuPDF renders the updated streams, independent of any appearance cache.
        with fitz.open(stream=no_text.tobytes()) as blank:
            for page in filled:
                before = render(original[page.number])
                after = render(page)
                text_only_baseline = render(blank[page.number])
                originals = list(original[page.number].widgets())
                new_widgets = list(page.widgets())
                assert len(originals) == len(new_widgets), label
                allowed = []
                for old_widget, widget in zip(originals, new_widgets):
                    field = widget.field_name
                    assert old_widget.field_name == field and old_widget.rect == widget.rect, label
                    if field not in expected:
                        assert widget.field_value == old_widget.field_value, f"{label}: unmapped {field} /V changed"
                        for key in ("V", "AS", "AP"):
                            assert filled.xref_get_key(widget.xref, key) == original.xref_get_key(old_widget.xref, key), (
                                f"{label}: unmapped {field} /{key} changed"
                            )
                        continue
                    seen[field] += 1
                    mapped = (widget.rect * page.rotation_matrix * SCALE).irect
                    box = (max(0, mapped.x0), max(0, mapped.y0), min(after[0], mapped.x1), min(after[1], mapped.y1))
                    assert box[2] > box[0] and box[3] > box[1], (label, field, box)
                    allowed.append(box)
                    if field in checkboxes or field in radios:
                        state = checkboxes[field] if field in checkboxes else radios[field]["widgets"][seen[field] - 1]
                        assert filled.xref_get_key(widget.xref, "AS") == ("name", f"/{state}"), (label, field, "invalid /AS")
                        assert filled.xref_get_key(widget.xref, "AP") == original.xref_get_key(old_widget.xref, "AP"), (
                            f"{label}: button {field} /AP changed"
                        )
                        bounds, amount = ink_bounds(before, after, box)
                        inset = min(bounds[0] - box[0], bounds[1] - box[1], box[2] - bounds[2], box[3] - bounds[3]) if amount else None
                        if filled.xref_get_key(widget.xref, "AS") != original.xref_get_key(old_widget.xref, "AS"):
                            assert amount and inset >= 3, (label, field, "button state changed without visible inset ink", box)
                        elif designer and field in radios:
                            assert amount == 0, (label, field, "unselected authored radio changed its off pixels")
                        state_key = "checkboxState" if field in checkboxes else "radioState"
                        canonical = {}
                        if rule_applied is not None and field in checkboxes:
                            field_xref = widget.xref
                            while True:
                                kind, parent = filled.xref_get_key(field_xref, "Parent")
                                if kind != "xref":
                                    break
                                field_xref = int(parent.split()[0])
                            kind, value = filled.xref_get_key(field_xref, "V")
                            assert (kind, value) == ("name", f"/{expected[field]}"), (label, field, "canonical /V", value)
                            kind, appearance = filled.xref_get_key(widget.xref, f"AP/N/{state}")
                            assert kind == "xref" and filled.xref_stream(int(appearance.split()[0])), (label, field, "empty active /AP")
                            canonical = {"canonicalValue": value, "activeAppearanceNonempty": True}
                        results.append({"field": field, "page": page.number + 1, state_key: state,
                                        "inkBboxAt4x": bounds if amount else None, "inkPixelsAt4x": amount, "minWidgetEdgeInsetAt4x": inset,
                                        **canonical})
                        continue
                    assert (widget.field_value or "") == expected[field], (label, field, widget.field_value, expected[field])
                    bounds, amount = ink_bounds(text_only_baseline, after, box)
                    display = dropdowns.get(field, {}).get("label", expected[field])
                    if display.strip():
                        assert amount, f"{label}: {field} has no visible ink"
                        inset = min(bounds[0] - box[0], bounds[1] - box[1], box[2] - bounds[2], box[3] - bounds[3])
                        assert inset >= 3, (label, field, ink_bounds(text_only_baseline, after, box), box)
                    else:
                        assert not amount, f"{label}: blank {field} has visible ink"
                        inset = None
                    measured_alignment = check_alignment(alignments[field], filled, widget, page, bounds, box, label, bool(designer)) if field in alignments else {}
                    results.append({"field": field, "page": page.number + 1, "inkBboxAt4x": bounds if amount else None,
                                    "inkPixelsAt4x": amount, "minWidgetEdgeInsetAt4x": inset, **measured_alignment,
                                    **({"canonicalValue": widget.field_value or "", "activeAppearanceNonempty": True}
                                       if rule_applied is not None or case.get("redaction") else {}),
                                    **({"dropdownLabel": display} if field in dropdowns else {})})
                assert_same_outside(before, after, allowed, f"{label} page {page.number + 1}")
                assert_same_outside(text_only_baseline, after, allowed, f"{label} text on page {page.number + 1}")
    assert set(seen) == set(expected), (label, seen, list(expected))
    redaction = case.get("redaction")
    redaction_proof = {}
    if redaction:
        with fitz.open(after_path) as editable, fitz.open(directory / redaction["flattened"]) as flattened:
            assert len(editable) == len(flattened), label
            forbidden = [(prefix.encode(), prefix.encode("utf-16-be").hex().upper().encode(), prefix.encode("utf-16-be").hex().encode())
                         for prefix in redaction["concealedPrefixes"]]
            def objects(document):
                for xref in range(1, document.xref_length()):
                    try:
                        content = document.xref_object(xref).encode()
                    except RuntimeError as error:
                        if "cannot find object in xref" not in str(error):
                            raise
                        # Deleting orphan displays and defaults leaves free xref slots.
                        continue
                    if document.xref_is_stream(xref):
                        content += document.xref_stream(xref)
                    yield xref, content
            with fitz.open(before_path) as original:
                original_objects = [content for _, content in objects(original)]
            assert all(any(encoding in content for content in original_objects for encoding in prefix) for prefix in forbidden), (
                label, "the source must contain each tested prefix"
            )
            for pdf in (editable, flattened):
                for xref, content in objects(pdf):
                    assert not any(encoding in content for prefix in forbidden for encoding in prefix), (label, "concealed prefix survived", xref)
            for page in editable:
                printed = flattened[page.number]
                assert not list(printed.widgets()) and render(page) == render(printed), label
                for widget in page.widgets():
                    name = widget.field_name
                    if name not in redaction["fields"]:
                        continue
                    assert editable.xref_get_key(widget.xref, "DV") == ("null", "null"), (label, name, "stale /DV")
                    assert editable.xref_get_key(widget.xref, "RV") == ("null", "null"), (label, name, "stale /RV")
                    assert editable.xref_get_key(widget.xref, "AP/R") == ("null", "null"), (label, name, "stale rollover")
                    stream = editable.xref_stream(appearance_xref(editable, widget))
                    actual = "".join(bytes.fromhex(span.group(1).decode()).decode("utf-16") for span in COVER_SPAN.finditer(stream))
                    assert actual == widget.field_value == expected[name], (label, name, actual)
        redaction_proof = {"redactedFields": redaction["fields"], "concealedPrefixMatches": 0,
                           "editableAndFlattenedPixelsIdenticalAt4x": True}
    if case.get("customFont"):
        warnings = fitz.TOOLS.mupdf_warnings(reset=True)
        assert not warnings, f"{label}: MuPDF emitted font or appearance warnings: {warnings}"
    return {"label": label, "outsideMappedWidgetChangedPixels": 0, "clippedInkPixels": 0, "widgets": results,
            **redaction_proof,
            **({"ruleApplied": rule_applied} if rule_applied is not None else {}),
            **({"migratedPreset": True} if case.get("migratedPreset") else {}),
            **({"designer": designer} if designer else {})}


def check_merged(spec, directory):
    with fitz.open(directory / spec["pdf"]) as merged:
        index = 0
        for row in spec["rows"]:
            with fitz.open(directory / row) as one:
                for source_page in one:
                    output_page = merged[index]
                    assert not list(output_page.widgets()), f"merged page {index + 1} still has widgets"
                    assert render(source_page) == render(output_page), f"merged page {index + 1} differs from {row} page {source_page.number + 1}"
                    index += 1
        assert index == len(merged), "merged page count differs from the individual PDFs"
    return index


def check_r2_merged(spec, directory):
    checked = check_merged(spec, directory)
    rotations = spec["rotations"]
    with fitz.open(directory / spec["pdf"]) as merged:
        assert merged.xref_get_key(merged.pdf_catalog(), "AcroForm") == ("null", "null")
        assert checked == len(spec["chinese"]) * len(rotations)
        for page in merged:
            row, index = divmod(page.number, len(rotations))
            assert page.rotation == rotations[index]
            # Verify painted glyphs here. The PDF generator separately checks the stored /V.
            # PyMuPDF 1.26.7 can fault while extracting the mixed-run ActualText overlay.
            printed = page.get_text(flags=fitz.TEXTFLAGS_TEXT | fitz.TEXT_IGNORE_ACTUALTEXT)
            words = spec["chinese"][row]
            assert words in printed and "OLD NOTE" not in printed, (page.number, printed)
            glyphs = {code: gid for span in page.get_texttrace() for code, gid, *_ in span["chars"]}
            assert all(glyphs.get(ord(char), 0) > 0 for char in words), (page.number, "missing CJK outlines")
            assert any(gid > 0 and 0x600 <= code <= 0x6FF for code, gid in glyphs.items()), (page.number, "missing Arabic glyphs")
    return {"pagesPixelIdenticalAt4x": checked, "rotations": rotations, "orphanWidgets": 0,
            "acroFormPresent": False, "missingMixedGlyphs": 0}


def check_cover_ink(page, footer):
    width, height, samples = render(page)
    reds = samples[::CHANNELS]
    dark = reds.translate(DARK_PIXELS)
    margin = 39 * 4
    white = b"\xff" * margin
    assert reds[:width * margin] == reds[-width * margin:] == b"\xff" * (width * margin), (
        f"cover page {page.number + 1}: ink crossed the top or bottom margin"
    )
    bounds = [width, height, 0, 0]
    amount = 0
    for y in range(margin, height - margin):
        start = y * width
        assert reds[start:start + margin] == reds[start + width - margin:start + width] == white, (
            f"cover page {page.number + 1}: ink crossed a side margin"
        )
        row = dark[start:start + width]
        if b"\x01" not in row:
            continue
        amount += row.count(b"\x01")
        bounds = [min(bounds[0], row.index(b"\x01")), min(bounds[1], y),
                  max(bounds[2], row.rindex(b"\x01") + 1), max(bounds[3], y + 1)]
    assert amount > 1_000, f"cover page {page.number + 1}: missing text ink at 4x"
    inset = min(bounds[0], bounds[1], width - bounds[2], height - bounds[3])
    evidence = {"page": page.number + 1, "inkBboxAt4x": bounds, "inkPixelsAt4x": amount, "minPageEdgeInsetAt4x": inset}
    if footer:
        left = right = 0
        for y in range(height - 50 * 4, height - margin):
            row = dark[y * width:(y + 1) * width]
            left += row[:width // 2].count(b"\x01")
            right += row[width // 2:].count(b"\x01")
        assert left > 100 and right > 100, f"cover page {page.number + 1}: missing left or right custody footer ink"
        evidence["custodyFooter"] = {"text": footer, "leftInkPixelsAt4x": left, "rightInkPixelsAt4x": right}
    return evidence


def check_batch_diff_summary(spec, directory):
    fitz.TOOLS.mupdf_warnings(reset=True)
    with fitz.open(directory / spec["pdf"]) as doc:
        assert len(doc) == 1, "M27 summary must be one page"
        page = doc[0]
        assert len(page.get_fonts()) == 2 and not list(page.widgets()), "expected shaped fonts and printable static page"
        lines = [bytes.fromhex(value.decode()).decode("utf-16") for value, _ in COVER_SPAN.findall(page.read_contents())]
        assert "Delta Reprint Summary" in lines and "مُلَخَّصُ إِعَادَةِ الطِّبَاعَةِ" in lines
        for key, arabic in (("unchanged", "دون تغيير"), ("modified", "مُعدَّلة"), ("added", "مُضافة"), ("removed", "محذوفة")):
            assert f"{key.title()}: {spec['counts'][key]}" in lines
            assert f"{arabic}: {spec['counts'][key]}" in lines
        reprint = spec["reprint"]
        for key, english, arabic in (("fullPages", "New batch sheets", "أوراق الدفعة الجديدة"),
                                     ("deltaPages", "Reprint sheets", "أوراق إعادة الطباعة"),
                                     ("savedPages", "Sheets saved", "الأوراق المُوفَّرة")):
            assert f"{english}: {reprint[key]}" in lines and f"{arabic}: {reprint[key]}" in lines
        assert f"Reprint savings: {reprint['savingsPercent']}%" in lines and "One PDF page per sheet." in lines
        assert f"التوفير في الطباعة: {reprint['savingsPercent']}٪" in lines and "كل صفحة من الملف تُطبع على ورقة واحدة." in lines
        evidence = check_cover_ink(page, None)
        width, _, samples = render(page)
        red = samples[::CHANNELS]
        left, right = math.ceil(page.rect.width * 2 - 46), math.floor(page.rect.width * 2 + 46)
        white = b"\xff" * (right - left)
        bilingual_bands = []
        for top, height in [(778, 42), *((694 - index * 49, 38) for index in range(7)), (320, 48), (255, 42)]:
            english = arabic = 0
            for y in range(math.floor((page.rect.height - top) * 4), math.ceil((page.rect.height - top + height) * 4)):
                row = red[y * width:(y + 1) * width]
                assert row[left:right] == white, "M27 text crossed the central gutter"
                english += row[:left].translate(DARK_PIXELS).count(b"\x01")
                arabic += row[right:].translate(DARK_PIXELS).count(b"\x01")
            assert min(english, arabic) > 100, "missing ink in an M27 bilingual line"
            bilingual_bands.append({"en": english, "ar": arabic})
        assert not fitz.TOOLS.mupdf_warnings(reset=True), "M27 summary caused a renderer warning"
        return {**evidence, "clippedPixels": 0, "bilingualBands": bilingual_bands, "counts": spec["counts"], "reprint": reprint}


def check_bilingual_panel_ink(page):
    width, _, samples = render(page)
    red = samples[::CHANNELS]
    middle = page.rect.width * 2
    left = math.ceil(middle - 12 * 4)
    right = math.floor(middle + 12 * 4)
    table = min(drawing["rect"].y0 for drawing in page.get_drawings() if drawing["rect"].width > 500)
    table_start = math.floor(table * 4) - 2
    white = b"\xff" * (right - left)
    left_ink = right_ink = 0
    for row in range(40 * 4 - 1, table_start):
        start = row * width
        assert red[start + left:start + right] == white, "bilingual cover header ink crossed the central gutter"
        left_ink += red[start:start + left].translate(DARK_PIXELS).count(b"\x01")
        right_ink += red[start + right:start + width].translate(DARK_PIXELS).count(b"\x01")
    assert left_ink > 300 and right_ink > 300, "both bilingual panels need shaped text ink"
    return {"en": left_ink, "ar": right_ink}


def check_covered_merge(spec, directory):
    cover_pages = spec["coverPages"]
    expected = spec["expectedText"]
    fitz.TOOLS.mupdf_warnings(reset=True)
    with fitz.open(directory / spec["pdf"]) as merged, fitz.open(directory / spec["plainPdf"]) as plain:
        assert len(merged) == len(plain) + cover_pages
        ink = []
        index_rows = []
        for page_number in range(cover_pages):
            page = merged[page_number]
            assert abs(page.rect.width - 595.28) < 0.01 and abs(page.rect.height - 841.89) < 0.01
            assert not list(page.widgets()) and not page.get_images(), "cover must be printable vector text"
            spans = [(bytes.fromhex(value.decode("ascii")).decode("utf-16"), operators)
                     for value, operators in COVER_SPAN.findall(page.read_contents())]
            titles = expected["titles"] if "titles" in expected else [expected["title"]]
            header = [*titles, *(expected["details"] if page_number == 0 else []), *expected["headings"]]
            assert [text for text, _ in spans[:len(header)]] == header, (spec["pdf"], page_number, spans[:len(header)])
            assert all(b" Tj" in operators for _, operators in spans), f"{spec['pdf']}: cover text span has no glyphs"
            footer = expected.get("footer")
            if footer:
                assert spans[-1][0] == footer, f"{spec['pdf']}: displayed custody fingerprints differ from the source bytes"
            cells = spans[len(header):-1] if footer else spans[len(header):]
            assert len(cells) % 4 == 0, f"{spec['pdf']}: incomplete cover table"
            for offset in range(0, len(cells), 4):
                ordinal, row_number, filename, pages = cells[offset:offset + 4]
                if filename[0] in expected["wrappedFilenames"]:
                    assert filename[1].count(b"BT\n") > 1, f"{spec['pdf']}: expected filename to wrap"
                index_rows.append((ordinal[0], row_number[0], filename[0], pages[0]))
            proof = check_cover_ink(page, footer)
            if "titles" in expected:
                proof["bilingualPanelInkAt4x"] = check_bilingual_panel_ink(page)
            ink.append(proof)
        index = 0
        expected_index = []
        for ordinal, (row, filename, row_number) in enumerate(zip(spec["rows"], expected["filenames"], expected["rowNumbers"], strict=True), 1):
            with fitz.open(directory / row) as original:
                start, end = index + cover_pages + 1, index + cover_pages + len(original)
                pages = str(start) if start == end else f"{start}–{end}"
                expected_index.append((str(ordinal), str(row_number), filename, pages))
                for source_page in original:
                    page = merged[index + cover_pages]
                    assert not list(page.widgets()), f"{spec['pdf']}: index target page {page.number + 1} still has widgets"
                    image = render(page)
                    assert image == render(source_page), f"{spec['pdf']}: page {page.number + 1} differs from {row}"
                    assert image == render(plain[index]), f"{spec['pdf']}: prepending the cover changed page {index + 1}"
                    index += 1
        assert index_rows == expected_index, f"{spec['pdf']}: displayed cover index differs from actual row pages"
        assert index == len(plain)
    warnings = fitz.TOOLS.mupdf_warnings(reset=True)
    assert not warnings, f"{spec['pdf']}: MuPDF emitted warnings: {warnings}"
    return {"pdf": spec["pdf"], "coverPages": ink, "verifiedIndexRows": len(index_rows),
            "clippedCoverInkPixels": 0, "rowPagesPixelIdentical": index}


def check_zip(spec, directory):
    pages = 0
    with ZipFile(directory / spec["editable"]) as editable, ZipFile(directory / spec["flattened"]) as flattened:
        assert editable.namelist() == flattened.namelist() == spec["rows"]
        for name in spec["rows"]:
            original = editable.read(name)
            assert original == (directory / name).read_bytes(), f"editable ZIP changed {name}"
            with fitz.open(stream=original) as row, fitz.open(stream=flattened.read(name)) as flat:
                assert len(row) == len(flat), f"flattened member {name} lost a page"
                assert flat.xref_get_key(flat.pdf_catalog(), "AcroForm")[0] == "null", f"{name} still has an AcroForm"
                for old_page, flat_page in zip(row, flat):
                    assert not list(flat_page.widgets()), f"{name} page {flat_page.number + 1} still has widgets"
                    assert len(flat_page.get_images()) == len(old_page.get_images()), f"{name} acquired a raster image"
                    assert render(old_page) == render(flat_page), f"{name} page {flat_page.number + 1} differs at 4x"
                    pages += 1
    return pages


def check_watermark(spec, directory):
    fitz.TOOLS.mupdf_warnings(reset=True)
    with fitz.open(directory / spec["plainPdf"]) as plain, fitz.open(directory / spec["pdf"]) as stamped:
        assert len(plain) == len(stamped), spec["label"]
        pages = []
        for old, new in zip(plain, stamped, strict=True):
            assert old.rect == new.rect and old.rotation == new.rotation, spec["label"]
            assert not list(new.widgets()) and new.get_images() == old.get_images(), spec["label"]
            spans = [(bytes.fromhex(value.decode("ascii")).decode("utf-16"), operators)
                     for value, operators in COVER_SPAN.findall(new.read_contents())]
            assert len(spans) == 1 and spans[0][0] == spec["text"], (spec["label"], spans)
            assert b"<0000> Tj" not in spans[0][1] and b" Tj" in spans[0][1], spec["label"]
            traces = [span for span in new.get_texttrace() if abs(span["opacity"] - spec["opacity"]) < 0.005]
            assert traces, f"{spec['label']}: no visible stamp glyph traces"
            for span in traces:
                direction = fitz.Point(*span["dir"]) * new.rotation_matrix - fitz.Point(0, 0) * new.rotation_matrix
                assert abs(math.degrees(math.atan2(-direction.y, direction.x)) - spec["angle"]) < 0.1, (
                    spec["label"], new.rotation, span["dir"], direction, spec["angle"]
                )
                assert all(char[1] > 0 for char in span["chars"]), spec["label"]
            before, after = render(old), render(new)
            width, height = after[:2]
            bounds, amount = ink_bounds(before, after, (0, 0, width, height))
            inset = min(bounds[0], bounds[1], width - bounds[2], height - bounds[3])
            assert amount > 1_000 and inset >= 16, (spec["label"], bounds, amount, inset)
            # Actual templates can use near-black instead of exact black.
            # A black translucent stamp must not brighten any dark RGB pixel.
            old_rgb, new_rgb = before[2], after[2]
            old_ink = 0
            for pixel, red in enumerate(old_rgb[::CHANNELS]):
                if red >= 64:
                    continue
                offset = pixel * CHANNELS
                if old_rgb[offset + 1] >= 64 or old_rgb[offset + 2] >= 64:
                    continue
                old_ink += 1
                assert all(new_rgb[offset + channel] <= old_rgb[offset + channel] for channel in range(CHANNELS)), spec["label"]
            assert old_ink > 10, spec["label"]
            pages.append({"page": new.number + 1, "rotation": new.rotation, "inkBboxAt4x": bounds,
                          "inkPixelsAt4x": amount, "minPageEdgeInsetAt4x": inset, "originalDarkPixelsPreserved": old_ink})
        if "zip" in spec:
            with ZipFile(directory / spec["zip"]) as archive:
                assert archive.namelist() == [spec["member"]], spec["label"]
                with fitz.open(stream=archive.read(spec["member"])) as flattened:
                    assert len(flattened) == len(stamped), spec["label"]
                    assert all(render(first) == render(second) for first, second in zip(flattened, stamped, strict=True)), spec["label"]
    warnings = fitz.TOOLS.mupdf_warnings(reset=True)
    assert not warnings, f"{spec['label']}: MuPDF warnings: {warnings}"
    return {"label": spec["label"], "pdf": spec["pdf"], "clippedWatermarkInkPixels": 0, "pages": pages}


def check_qr_stamp(spec, directory):
    modules = spec["modules"]
    size = len(modules)
    assert size in range(21, 42, 4) and all(len(row) == size for row in modules)
    inset = 9 * 4
    stamp = spec["sizePt"] * 4
    cell = stamp / (size + 8)
    finder = ["1111111", "1000001", "1011101", "1011101", "1011101", "1000001", "1111111"]
    cover = spec["coverPages"]
    pages = []
    fitz.TOOLS.mupdf_warnings(reset=True)
    with ZipFile(directory / spec["zip"]) as archive, \
            fitz.open(directory / spec["pdf"]) as merged, \
            fitz.open(directory / spec["plainPdf"]) as plain, \
            fitz.open(stream=archive.read(spec["member"]), filetype="pdf") as member:
        assert len(merged) == len(plain) == cover + len(member)
        for index in range(cover):
            assert render(merged[index]) == render(plain[index]), "QR changed a cover page"
        for index, zip_page in enumerate(member):
            page = merged[cover + index]
            baseline = plain[cover + index]
            assert not list(page.widgets()) and not page.get_images(), "QR output must use vector page content"
            actual = render(page)
            assert actual == render(zip_page), "merged and flattened ZIP QR pixels differ"
            width, height, data = actual
            expected_width, expected_height = page.rect.width * 4, page.rect.height * 4
            x = expected_width - inset - stamp if spec["corner"].endswith("right") else inset
            y = expected_height - inset - stamp if spec["corner"].startswith("bottom") else inset
            allowed = (math.floor(x), math.floor(y), math.ceil(x + stamp), math.ceil(y + stamp))
            assert 0 < allowed[0] < allowed[2] < width and 0 < allowed[1] < allowed[3] < height
            assert_same_outside(render(baseline), actual, [allowed], f"QR page {index + 1}")

            def value(px, py):
                offset = (py * width + px) * CHANNELS
                return data[offset:offset + CHANNELS]

            measured = []
            for row in range(-4, size + 4):
                measured_row = []
                for col in range(-4, size + 4):
                    dark = 0 <= row < size and 0 <= col < size and modules[row][col]
                    monochrome = b"\x00" * CHANNELS if dark else b"\xff" * CHANNELS
                    x0, y0 = x + (col + 4) * cell, y + (row + 4) * cell
                    # Sample the interior of each module and leave room for
                    # raster antialiasing at the borders.
                    cores = [value(px, py) for py in range(math.ceil(y0 + 0.25), math.floor(y0 + cell - 1.25) + 1)
                             for px in range(math.ceil(x0 + 0.25), math.floor(x0 + cell - 1.25) + 1)]
                    assert cores and all(pixel == monochrome for pixel in cores), (spec["pdf"], index, col, row, monochrome, cores)
                    measured_row.append(cores[0] == b"\x00" * CHANNELS)
                if 0 <= row < size:
                    measured.append(measured_row[4:-4])
            assert measured == modules, "independent pixel matrix does not match the expected QR"
            for left, top in ((0, 0), (size - 7, 0), (0, size - 7)):
                assert ["".join(str(int(bit)) for bit in row[left:left + 7]) for row in measured[top:top + 7]] == finder
            # The four-module strips must be completely white away from the
            # shared painted boundaries, including seams between white cells.
            l, t, r, b = math.ceil(x + 0.5), math.ceil(y + 0.5), math.floor(x + stamp - 1.5), math.floor(y + stamp - 1.5)
            inner_l, inner_t, inner_r, inner_b = (x + 4 * cell, y + 4 * cell, x + stamp - 4 * cell, y + stamp - 4 * cell)
            for py in range(t, b + 1):
                for px in range(l, r + 1):
                    if px + 1.5 <= inner_l or px - 0.5 >= inner_r or py + 1.5 <= inner_t or py - 0.5 >= inner_b:
                        assert value(px, py) == b"\xff" * CHANNELS, "non-white quiet zone"
            pages.append({"rotation": page.rotation, "boundsAt4x": allowed, "sizePt": spec["sizePt"],
                          "verifiedModules": size * size, "quietZoneModules": 4, "finderPatterns": 3,
                          "clippedPixels": 0, "pixelDiffOutsideStamp": 0})
    warnings = fitz.TOOLS.mupdf_warnings(reset=True)
    assert not warnings, f"{spec['pdf']}: MuPDF emitted warnings: {warnings}"
    return {"pdf": spec["pdf"], "zip": spec["zip"], "coverPagesUnchanged": cover, "pages": pages}


def check_m20_proof(spec, directory):
    seal = spec["seal"]
    pages = []
    with fitz.open(directory / spec["filled"]) as filled, fitz.open(directory / spec["original"]) as legacy, \
            fitz.open(directory / spec["pdf"]) as stamped, fitz.open(directory / spec["preview"]) as preview, \
            fitz.open(directory / spec["qrReference"]) as qr, fitz.open(directory / spec["printReference"]) as plain, \
            ZipFile(directory / spec["zip"]) as archive, \
            fitz.open(stream=archive.read(spec["filled"]), filetype="pdf") as member:
        assert len(filled) == len(legacy) == len(stamped) == len(preview) == len(qr) == len(member) == 2
        for index, current in enumerate(filled):
            reference = legacy[index]
            overlay = stamped[index]
            base_widgets = {widget.field_name: widget for widget in reference.widgets()}
            widgets = {widget.field_name: widget for widget in current.widgets()}
            assert [widgets[name].field_value for name in ("Date", "ID", "Sentinel")] == ["٠٠١٢٣", "00123", "KEEP 00109"]
            assert [base_widgets[name].field_value for name in ("Date", "ID")] == ["00123", "00123"]
            boxes = {name: tuple((widget.rect * current.rotation_matrix * SCALE).irect) for name, widget in widgets.items()}
            actual, before = render(current), render(reference)
            assert_same_outside(before, actual, [boxes["Date"], boxes["Notes"]], "M20 only Date and Notes can change")
            assert ink_bounds(before, actual, boxes["Date"])[1] > 0, "Eastern and Western numerals are pixel-identical"
            assert ink_bounds(before, actual, boxes["Notes"])[1] > 0, "Notes line-height and padding did not change pixels"

            def notes_layout(doc, widget):
                stream = doc.xref_stream(appearance_xref(doc, widget))
                runs = re.findall(rb"\bBT\n(.*?)\bET\n", stream, re.S)
                assert len(runs) == 2, "M20 Notes must retain both lines"
                positions = [re.findall(rb"1 0 0 1 ([\d.\-]+) ([\d.\-]+) Tm", run) for run in runs]
                baselines = [min(float(y) for _, y in line) for line in positions]
                assert all(b" 12 Tf" in run for run in runs)
                return baselines[0] - baselines[1], [float(x) for line in positions for x, _ in line]

            old_gap, old_notes_x = notes_layout(legacy, base_widgets["Notes"])
            new_gap, new_notes_x = notes_layout(filled, widgets["Notes"])
            # Diacritic offsets are unchanged at the held font size. At least 1 em separates the baselines.
            assert new_gap - old_gap >= 12 * 0.3 - 1e-8, (old_gap, new_gap)
            user_unit = (1, 2)[index]
            padding_increase_pt = 6 - 1.6 * user_unit
            assert all(abs((old - new) * user_unit - padding_increase_pt) < 1e-8
                       for old, new in zip(old_notes_x, new_notes_x, strict=True)), "Notes padding must be measured in physical points"

            width, height, _ = print_pixels = render(overlay)
            assert print_pixels == render(member[index]), "Merged and flattened ZIP pixels differ"
            assert not list(overlay.widgets()) and not overlay.get_images(), "Approval seal output must stay vector"
            inset = 9 * 4
            stamp_width, stamp_height = spec["widthPt"] * 4, spec["heightPt"] * 4
            allowed = (inset, inset, inset + stamp_width, inset + stamp_height)
            assert allowed[2] < width and allowed[3] < height
            qr_only = render(qr[index])
            qr_side = spec["qrSizePt"] * 4
            qr_box = (width - inset - qr_side, height - inset - qr_side, width - inset, height - inset)
            preview_pixels = render(preview[index])
            # MuPDF can paint an interactive widget differently from the same
            # appearance when flattened. Match the two stamps exactly and
            # compare the surrounding content to its own unmarked counterpart.
            assert_same_outside(actual, preview_pixels, [allowed, qr_box], f"M20 preview page {index + 1}")
            assert not any(ink_bounds(print_pixels, preview_pixels, box)[1] for box in (allowed, qr_box)), "Preview and print stamps differ"
            assert_same_outside(qr_only, print_pixels, [allowed], f"M20 approval seal page {index + 1}, including all QR modules")
            bounds, pixels = ink_bounds(qr_only, print_pixels, allowed)
            assert pixels > 500 and min(bounds[0] - allowed[0], bounds[1] - allowed[1], allowed[2] - bounds[2], allowed[3] - bounds[3]) >= 0
            for left, top, right, bottom in boxes.values():
                assert min(allowed[2], right) <= max(allowed[0], left) or min(allowed[3], bottom) <= max(allowed[1], top)
            spans = [bytes.fromhex(value.decode("ascii")).decode("utf-16") for value, _ in COVER_SPAN.findall(overlay.read_contents())]
            assert spans == [seal["labelEn"], seal["labelAr"], seal["issueDate"]], spans
            border = [drawing for drawing in overlay.get_drawings() if drawing["type"] == "s" and drawing["color"]
                      and all(abs(actual - expected) < 1e-5 for actual, expected in zip(drawing["color"], (0.12, 0.23, 0.29), strict=True))]
            assert len(border) == 2, "Missing vector double border"
            pages.append({"rotation": overlay.rotation, "pageSizePt": [overlay.rect.width, overlay.rect.height],
                          "sealBoundsAt4x": allowed, "sealInkBoundsAt4x": bounds, "sealInkPixelsAt4x": pixels,
                          "notesBaselineGapBefore": old_gap, "notesBaselineGapAfter": new_gap, "notesPaddingIncreasePt": padding_increase_pt,
                          "unstampedInteractiveVsFlattenedChangedPixels": ink_bounds(actual, render(plain[index]), (0, 0, width, height))[1],
                          "logicalSealText": spans, "widgetOverlapPixels": 0, "qrPixelsChanged": 0, "pixelsChangedOutsideSeal": 0})
    return {"pages": pages, "easternDate": "٠٠١٢٣", "westernId": "00123", "unmapped": "KEEP 00109",
            "blockedWidget": spec["overlapWithWidget"], "blockedQr": spec["overlapWithQr"]}


def check_m28_seal(spec, directory):
    seal = spec["seal"]
    text = [seal["labelAr"], seal["labelEn"]] + ([spec["subline"]] if spec["subline"] else [])
    color = [int(spec["inkHex"][start:start + 2], 16) / 255 for start in (1, 3, 5)]
    pages = []
    with fitz.open(directory / spec["source"]) as source, fitz.open(directory / spec["preview"]) as preview, \
            fitz.open(directory / spec["pdf"]) as stamped, fitz.open(directory / spec["qrReference"]) as qr, \
            ZipFile(directory / spec["zip"]) as archive, \
            fitz.open(stream=archive.read(spec["source"]), filetype="pdf") as member:
        assert len(source) == len(preview) == len(stamped) == len(qr) == len(member) == len(spec["users"]) == 4
        for index, unit in enumerate(spec["users"]):
            page = stamped[index]
            assert page.rotation == index * 90 and not list(page.widgets()) and not page.get_images()
            pixels, qr_pixels = render(page), render(qr[index])
            assert pixels == render(member[index]), "Flattened and merged M28 outputs differ"
            inset = int((9 + spec["trimInset"] * unit) * 4)
            width, height = spec["widthPt"] * 4, spec["heightPt"] * 4
            allowed = (inset, inset, inset + width, inset + height)
            assert_same_outside(qr_pixels, pixels, [allowed], f"{spec['pdf']}, page {index + 1} including QR")
            bounds, count = ink_bounds(qr_pixels, pixels, allowed)
            assert count > 500 and bounds == list(allowed), (spec["pdf"], index, bounds, allowed)
            original_widgets = {widget.field_name: widget for widget in source[index].widgets()}
            preview_widgets = {widget.field_name: widget for widget in preview[index].widgets()}
            assert {name: widget.field_value for name, widget in preview_widgets.items()} == {"Record ID": "00123", "Keep": "KEEP 00109"}
            assert preview_widgets.keys() == original_widgets.keys()
            original_pixels, preview_pixels = render(source[index]), render(preview[index])
            for widget in original_widgets.values():
                widget_box = tuple((widget.rect * source[index].rotation_matrix * SCALE).irect)
                assert not ink_bounds(original_pixels, preview_pixels, widget_box)[1], "M28 touched editable widget pixels"
                x0, y0, x1, y1 = widget_box
                assert min(allowed[2], x1) <= max(allowed[0], x0) or min(allowed[3], y1) <= max(allowed[1], y0)
            assert ink_bounds(pixels, preview_pixels, allowed)[1] == 0, "M28 preview and print stamps differ"
            paths = [drawing for drawing in page.get_drawings() if drawing["type"] == "s" and drawing["color"]
                     and all(abs(a - b) < 1e-5 for a, b in zip(drawing["color"], color, strict=True))]
            if seal["geometry"] == "rectangular-double-border":
                # MuPDF exposes native rectangles as edges after a quarter turn.
                assert len(paths) == 2 and all([item[0] for item in path["items"]] in (["re"], ["l"] * 4) for path in paths)
            else:
                assert len(paths) == 1 and sum(item[0] == "c" for item in paths[0]["items"]) == 4
            assert [bytes.fromhex(value.decode("ascii")).decode("utf-16") for value, _ in COVER_SPAN.findall(page.read_contents())] == text
            # Use interior strips so the frame cannot satisfy any text assertion.
            center = inset + height // 2
            strips = [(4, 19), (-11, 0), (-22, -13)] if spec["subline"] else [(4, 19), (-14, -2)]
            bands = []
            for label, (low, high) in zip(text, strips, strict=True):
                text_box = (inset + 18 * 4, center - high * 4, inset + width - 18 * 4, center - low * 4)
                _, ink = ink_bounds(qr_pixels, pixels, text_box)
                assert ink > 60, (spec["pdf"], index, label, ink)
                bands.append({"text": label, "inkPixelsAt4x": ink})
            pages.append({"rotation": page.rotation, "userUnit": unit, "sealBoundsAt4x": allowed,
                          "sealInkBoundsAt4x": bounds, "sealInkPixelsAt4x": count, "bands": bands,
                          "clippedPixels": 0, "widgetOverlapPixels": 0, "qrPixelsChanged": 0})
    warnings = fitz.TOOLS.mupdf_warnings(reset=True)
    assert not warnings, f"{spec['pdf']}: MuPDF emitted warnings: {warnings}"
    return {"geometry": seal["geometry"], "ink": seal["ink"], "pdf": spec["pdf"], "pages": pages}


def record_boxes(width, height, grid=2):
    # Recalculate placement from the reference page's displayed dimensions.
    candidates = []
    layouts = ((595.28, 841.89, 2, 2), (841.89, 595.28, 2, 2)) if grid == 4 else (
        (841.89, 595.28, 2, 1), (595.28, 841.89, 1, 2), (595.28, 841.89, 2, 1), (841.89, 595.28, 1, 2))
    for paper_width, paper_height, columns, rows in layouts:
        column_width = (paper_width - 36 - (columns - 1) * 18) / columns
        row_height = (paper_height - 36 - (rows - 1) * 18) / rows
        scale = min(column_width / width, row_height / height)
        x = 18 + (column_width - width * scale) / 2
        y = 18 + (row_height - height * scale) / 2
        positions = [(x + col * (column_width + 18), y + row * (row_height + 18)) for row in range(rows) for col in range(columns)]
        candidates.append((scale, paper_width, paper_height, positions))
    return max(candidates, key=lambda candidate: candidate[0])


def pixel_box(x0, y0, x1, y1):
    return math.floor(x0 * 4), math.floor(y0 * 4), math.ceil(x1 * 4), math.ceil(y1 * 4)


def cut_mark_boxes(x, y, right, bottom):
    for xx, dx in ((x, -1), (right, 1)):
        for yy, dy in ((y, -1), (bottom, 1)):
            start, end = sorted((xx + dx * 2, xx + dx * 7))
            yield pixel_box(start - 0.5, yy - 0.5, end + 0.5, yy + 0.5)
            start, end = sorted((yy + dy * 2, yy + dy * 7))
            yield pixel_box(xx - 0.5, start - 0.5, xx + 0.5, end + 0.5)


def check_imposed_record(image, source, scale, box, spec, index):
    width, _, pixels = image
    x, y, right, bottom = box
    source_pixmap = source.get_pixmap(matrix=fitz.Matrix(scale * 4, 0, 0, scale * 4, x * 4, y * 4), alpha=False)
    left_px, top_px, right_px, bottom_px = pixel_box(x, y, right, bottom)
    assert abs(source_pixmap.x - left_px) <= 1 and abs(source_pixmap.y - top_px) <= 1
    assert abs(source_pixmap.x + source_pixmap.width - right_px) <= 1 and abs(source_pixmap.y + source_pixmap.height - bottom_px) <= 1
    reference = source_pixmap.samples
    ink = 0
    changed = 0
    for line in range(source_pixmap.height):
        offset = line * source_pixmap.width * CHANNELS
        baseline = reference[offset:offset + source_pixmap.width * CHANNELS]
        offset = ((source_pixmap.y + line) * width + source_pixmap.x) * CHANNELS
        actual = pixels[offset:offset + source_pixmap.width * CHANNELS]
        baseline_red, actual_red = baseline[::CHANNELS], actual[::CHANNELS]
        ink += sum(baseline_red.translate(DARK_PIXELS))
        if actual != baseline:
            changed += sum(abs(old - new) > 48 for old, new in zip(baseline_red, actual_red, strict=True))
    assert ink > 500 and changed < ink * 0.10, (spec["pdf"], index, "imposed source ink differs", ink, changed)
    modules = spec["modules"][index]
    size = len(modules)
    stamp = spec["sizePt"] * scale
    cell = stamp / (size + 8)
    inset = 9 * scale
    stamp_x = right - inset - stamp if spec["corner"].endswith("right") else x + inset
    stamp_y = bottom - inset - stamp if spec["corner"].startswith("bottom") else y + inset
    assert cell * 4 > 2
    for row in range(-4, size + 4):
        for col in range(-4, size + 4):
            px = math.floor((stamp_x + (col + 4.5) * cell) * 4)
            py = math.floor((stamp_y + (row + 4.5) * cell) * 4)
            offset = (py * width + px) * CHANNELS
            dark = 0 <= row < size and 0 <= col < size and modules[row][col]
            assert pixels[offset:offset + CHANNELS] == (b"\x00" if dark else b"\xff") * CHANNELS, (
                spec["pdf"], index, "QR module or quiet zone differs", col, row)
    return {"sourceRotation": source.rotation, "boundsAt4x": [left_px, top_px, right_px, bottom_px],
            "referenceInkPixels": ink, "strongInkDiffAt4x": changed, "exactQrModules": size * size,
            "exactQrPayload": spec["payloads"][index]}


def check_imposition(spec, directory, verify_certificate=True):
    fitz.TOOLS.mupdf_warnings(reset=True)
    with fitz.open(directory / spec["pdf"]) as doc, fitz.open(directory / spec["referencePdf"]) as reference:
        cover_count = spec["coverPages"]
        records = spec["filenames"]
        grid = spec.get("grid", 2)
        sheet_count = math.ceil(len(records) / grid)
        cut_and_stack = spec.get("cutAndStack", False)
        assert len(doc) == cover_count + sheet_count
        assert len(reference) == cover_count + len(records)
        index_cells = []
        for page in list(doc)[:cover_count]:
            headings = [bytes.fromhex(value.decode("ascii")).decode("utf-16")
                        for value, _ in COVER_SPAN.findall(page.read_contents())]
            assert "Sheets" in headings and "الأوراق" in headings
            index_cells += headings[headings.index("الأوراق") + 1:]
            assert not list(page.widgets()) and not page.get_images() and not page.get_xobjects()
            assert not any(span["opacity"] < 1 for span in page.get_texttrace()), "cover was watermarked"
            check_cover_ink(page, None)
            check_bilingual_panel_ink(page)
        if cover_count:
            assert index_cells == [cell for index, (number, name) in enumerate(zip(spec["rowNumbers"], records, strict=True))
                                   for cell in (str(index + 1), str(number), name,
                                                str(cover_count + 1 + (index % sheet_count if cut_and_stack else index // grid)))]
        sheets = []
        for sheet_index, page in enumerate(list(doc)[cover_count:]):
            indices = [slot * sheet_count + sheet_index if cut_and_stack else sheet_index * grid + slot for slot in range(grid)]
            occupied = [(slot, index) for slot, index in enumerate(indices) if index < len(records)]
            source_page = reference[cover_count + occupied[0][1]]
            scale, paper_width, paper_height, positions = record_boxes(source_page.rect.width, source_page.rect.height, grid)
            assert abs(page.rect.width - paper_width) < 0.01 and abs(page.rect.height - paper_height) < 0.01
            assert not list(page.widgets()) and not page.get_images()
            assert len([entry for entry in page.get_xobjects() if entry[2] == 0]) == len(occupied)
            image = render(page)
            w, h, rgb = image
            allowed = []
            slot_proofs = []
            for slot, index in occupied:
                source = reference[cover_count + index]
                x, y = positions[slot]
                right, bottom = x + source.rect.width * scale, y + source.rect.height * scale
                record = pixel_box(x, y, right, bottom)
                assert all(not fitz.Rect(record).intersects(fitz.Rect(box)) for box in allowed), (spec["pdf"], "record/cut marks overlap")
                allowed.append(record)
                slot_proofs.append(check_imposed_record(image, source, scale, (x, y, right, bottom), spec, index))
                for left, top, r, b in cut_mark_boxes(x, y, right, bottom):
                    assert sum(value < 200 for line in range(top, b)
                               for value in rgb[(line * w + left) * CHANNELS:(line * w + r) * CHANNELS:CHANNELS]) >= 12
                    mark = (left, top, r, b)
                    assert all(not fitz.Rect(mark).intersects(fitz.Rect(box)) for box in allowed), (spec["pdf"], "trim mark overlap")
                    allowed.append(mark)
                if spec.get("requireWatermark", True):
                    assert any(0.20 < span["opacity"] < 0.24 and
                               fitz.Rect(x, y, right, bottom).contains(fitz.Rect(span["bbox"]))
                               for span in page.get_texttrace()), (spec["pdf"], index, "vector watermark missing from slot")
            guide_count = 2 if spec.get("centerCutGuides") else 0
            if grid == 4:
                paths = page.get_drawings()
                assert sum(p["type"] == "s" and abs(p["width"] - 0.35) < 0.001 and len(p["items"]) == 1 and
                           p["items"][0][0] == "l" for p in paths) == 8 * len(occupied), "vector trim line count differs"
                assert sum(p["type"] == "s" and abs(p["width"] - 0.25) < 0.001 for p in paths) == guide_count
                if guide_count:
                    center_x, center_y = paper_width / 2, paper_height / 2
                    guides = [pixel_box(center_x - 0.5, 8.5, center_x + 0.5, paper_height - 8.5),
                              pixel_box(8.5, center_y - 0.5, paper_width - 8.5, center_y + 0.5)]
                    for guide in guides:
                        assert all(not fitz.Rect(guide).intersects(fitz.Rect(box)) for box in allowed), "guide overlaps artwork or crop marks"
                    allowed.extend(guides)
            assert_same_outside((w, h, b"\xff" * (w * h * CHANNELS)), image, allowed, spec["pdf"])
            sheets.append({"sheet": cover_count + sheet_index + 1, "records": slot_proofs,
                           "cutLines": 8 * len(occupied), "guideLines": guide_count, "blankSlots": grid - len(occupied),
                           "pixelsOutsideRecordsAndCutLines": 0})
    warnings = fitz.TOOLS.mupdf_warnings(reset=True)
    assert not warnings, f"{spec['pdf']}: MuPDF emitted warnings: {warnings}"
    result = {"pdf": spec["pdf"], "coverPages": cover_count, "exactCoverIndexRows": len(records) if cover_count else 0, "sheets": sheets}
    if grid == 4 and verify_certificate:
        result["certificate"] = check_print_certificate(spec, directory, cover_count + sheet_count)
    return result


def check_print_certificate(spec, directory, sheets):
    digest = hashlib.sha256((directory / spec["pdf"]).read_bytes()).hexdigest()
    with fitz.open(directory / spec["certificate"]) as cert, fitz.open(directory / spec["referencePdf"]) as reference:
        assert len(cert) == 1 and not cert[0].get_images() and not list(cert[0].widgets())
        page = cert[0]
        text = [bytes.fromhex(value.decode("ascii")).decode("utf-16") for value, _ in COVER_SPAN.findall(page.read_contents())]
        assert [item for item in text if item.startswith("SHA-256 ")] == ["SHA-256 " + value for value in (
            spec["templateSha256"], spec["rosterSha256"], digest)]
        assert all(value in text for value in ("Print-Shop Preflight Certificate", "شهادة فحص المطبعة", "0 clipped fields verified",
            "Mapped text ink-fit preflight", "Imposition: 4-up", "Ready: 7  /  Excluded: 0", f"Physical sheets: {sheets}  /  Cover pages: {spec['coverPages']}",
            spec["templateName"], spec["rosterName"], spec["pdf"], "NotoNaskhArabic-Regular", "NotoSans-Regular")), text
        source = reference[spec["coverPages"]]
        scale, *_ = record_boxes(source.rect.width, source.rect.height, 4)
        min_text = next(item for item in text if re.fullmatch(r"\d+(?:\.\d+)? pt", item))
        assert abs(float(min_text.split()[0]) - spec["minimumUnscaledMappedFontPt"] * scale) < 0.0001
        image = render(page)
        w, h, _ = image
        assert_same_outside((w, h, b"\xff" * (w * h * CHANNELS)), image,
                            [pixel_box(35, 35, page.rect.width - 35, page.rect.height - 35)], spec["certificate"])
        traces = page.get_texttrace()
        for family in ("NotoNaskhArabic-Regular", "NotoSans-Regular"):
            assert any(family in span["font"] and len(span["chars"]) > 0 for span in traces)
    return {"pages": 1, "bilingual": True, "exactOutputSha256": digest, "minimumMappedFont": min_text, "pixelsOutsideMargins": 0}


def check_studio(spec, directory):
    fitz.TOOLS.mupdf_warnings(reset=True)
    label = spec["id"]
    with fitz.open(directory / spec["before"]) as original:
        assert len(original) == 1
        page = original[0]
        size = spec["sizePt"]
        assert all(abs(actual - expected) < 0.01 for actual, expected in zip((page.rect.width, page.rect.height), size, strict=True))
        spans = [bytes.fromhex(value.decode("ascii")).decode("utf-16") for value, _ in COVER_SPAN.findall(page.read_contents())]
        assert spans[:4] == spec["header"], (label, spans[:4])
        width, height, pixels = render(page, False)
        header_height = 116 if label == "visitor-badge-a6" else 196
        assert sum(pixels[:width * header_height * 4 * CHANNELS:CHANNELS].translate(DARK_PIXELS)) > 1000, (label, "header has no rendered ink")
    for filename in [spec["before"], *spec["after"]]:
        with fitz.open(directory / filename) as doc:
            width, height, pixels = render(doc[0])
            # The side gutters include each 72 pt corner square, its 9 pt
            # printer inset, plus one raster pixel of rounding tolerance.
            gutter = 81 * 4 + 1
            blank = b"\xff" * (gutter * CHANNELS)
            stride = width * CHANNELS
            for offset in range(0, len(pixels), stride):
                assert pixels[offset:offset + len(blank)] == pixels[offset + stride - len(blank):offset + stride] == blank, (
                    label, filename, "template artwork or filled ink entered the corner gutter")
            stripe = 9 * 4 * stride
            assert pixels[:stripe] == pixels[-stripe:] == b"\xff" * stripe, (label, filename, "ink crossed the vertical print margin")
    equal_pages = check_merged({"pdf": spec["printed"], "rows": spec["after"]}, directory)
    assert not fitz.TOOLS.mupdf_warnings(reset=True), label
    return {"id": label, "sizePt": size, "bilingualHeader": spec["header"], "fourClearQrCorners": True,
            "verticalPrintMarginPt": 9, "editableAndPrintedPixelIdentical": equal_pages}


def check_mena_grid(page):
    widgets = {widget.field_name: widget.rect for widget in page.widgets()}
    cells = [[widgets[f"Day{day:02}{column}"] for column in ("Arrival", "Departure", "Status")]
             for day in range(1, 32)]
    assert len(widgets) == 4 + 31 * 3 and all(len({rect.y0 for rect in row}) == 1 for row in cells)
    first = cells[0]
    assert all([rect.x0 for rect in row] == [rect.x0 for rect in first] for row in cells)
    assert all(abs(row[0].y0 - first[0].y0 - day * 17) < 0.01 for day, row in enumerate(cells))
    left, right = widgets["EmployeeName"].x0 - 1, first[-1].x1 + 1
    top, bottom = first[0].y0 - 27, cells[-1][0].y1 + 1
    width, _, pixels = render(page, False)

    def dark_run(positions, vertical):
        def dark(primary, secondary):
            x, y = (secondary, primary) if vertical else (primary, secondary)
            return pixels[(y * width + x) * CHANNELS] < 128

        start, end = (top, bottom) if vertical else (left, right)
        primary_range = range(round(start * 4) + 2, round(end * 4) - 2)
        for position in positions:
            center = round(position * 4)
            assert sum(any(dark(point, axis) for axis in range(center - 1, center + 2))
                       for point in primary_range) >= len(primary_range) * 0.98, (position, "missing printed grid rule")

    dark_run([top, *(row[0].y0 - 1 for row in cells), bottom], vertical=False)
    dark_run([left, *(rect.x0 - 1 for rect in first), right], vertical=True)
    return {"days": len(cells), "editableCells": sum(map(len, cells)), "horizontalRulesAt4x": 33, "verticalRulesAt4x": 5}


def check_mena_original_text(path, expected):
    positions = {}
    def remove_verified_span(match):
        text = bytes.fromhex(match[1].decode("ascii")).decode("utf-16")
        if text not in expected:
            return match[0]
        operators = match[2]
        matrices = re.findall(rb"1 0 0 1 ([\d.]+) ([\d.]+) Tm", operators)
        assert text not in positions and matrices and b" Tj" in operators, text
        positions[text] = list(zip(*[(float(x), float(y)) for x, y in matrices], strict=True))
        return b""

    with fitz.open(path) as original, fitz.open(path) as stripped:
        page = original[0]
        fonts = Path(os.environ.get("ARABIFORM_ASSET_ROOT", ".")) / "public" / "fonts"
        expected_fonts = {
            "ArabiFormStudioArabic": (fonts / "NotoNaskhArabic-Regular.ttf").read_bytes(),
            "ArabiFormStudioLatin": (fonts / "NotoSans-Regular.ttf").read_bytes(),
        }
        embedded = {font[4]: original.extract_font(font[0])[3] for font in page.get_fonts()}
        assert embedded == expected_fonts, (path, "original page is missing an exact bundled Noto font program")
        for xref in stripped[0].get_contents():
            stripped.update_stream(xref, COVER_SPAN.sub(remove_verified_span, stripped.xref_stream(xref)))
        assert set(positions) == set(expected), (path, set(expected) - set(positions))
        with fitz.open(stream=stripped.tobytes()) as control:
            for text, (xs, ys) in positions.items():
                clip = fitz.Rect(min(xs) - 6, page.rect.height - max(ys) - 18,
                                 max(xs) + 24, page.rect.height - min(ys) + 9)
                old, new = [item.get_pixmap(matrix=SCALE, clip=clip, colorspace=fitz.csRGB, annots=False).samples[::CHANNELS]
                            for item in (control[0], page)]
                assert sum(before >= 128 > after for before, after in zip(old, new, strict=True)) > 4, (path, text, "no rendered text")
    return len(positions)


def check_mena_starter(spec, directory, results):
    proof = check_studio(spec, directory)
    id = spec["id"]
    cases = [result for result in results if result["label"].startswith(f"MENA {id} row ")]
    assert len(cases) == len(spec["after"]) == 2, id
    ink_widgets = [widget for result in cases for widget in result["widgets"] if widget["minWidgetEdgeInsetAt4x"] is not None]
    assert ink_widgets, id
    path = directory / spec["before"]
    grid = None
    with fitz.open(path) as doc:
        assert doc.xref_get_key(doc.pdf_catalog(), "Perms")[0] == "null", id
        spans = [bytes.fromhex(value.decode("ascii")).decode("utf-16") for value, _ in COVER_SPAN.findall(doc[0].read_contents())]
        assert any("Synthetic Sample" in line and "عينة اصطناعية" in line for line in spans), id
        if id == "tax-invoice":
            assert "Formatting sample only. No ZATCA Phase 2 cryptographic signature." in spans
            assert any("لا يتضمن توقيعًا تشفيريًا" in line for line in spans), id
        if id == "eosb-settlement":
            assert "Estimate under Saudi Labor Law Articles 84–85. Confirm the payout via HRSD / Qiwa." in spans
            assert any("المادتين ٨٤ و٨٥" in line and "منصة قوى" in line for line in spans), id
        if id == "attendance-sheet":
            grid = check_mena_grid(doc[0])
    original_labels = spec["header"][:3]
    if grid:
        original_labels += ["Day", "اليوم", "Arrival", "الحضور", "Departure", "الانصراف", "Status", "الحالة",
                            *(f"{day:02}" for day in range(1, 32))]
    original_labels_at_4x = check_mena_original_text(path, original_labels)
    for filename, preview_name in zip(spec["after"], spec["previews"], strict=True):
        with fitz.open(directory / filename) as editable, fitz.open(directory / preview_name) as preview:
            assert render(editable[0]) == render(preview[0]), (id, filename, "preview and delivered PDF differ at 4x")
    assert not fitz.TOOLS.mupdf_warnings(reset=True), id
    return {**proof, "fixture": spec["filename"], "filledRows": len(cases), "widgetsWithInk": len(ink_widgets),
            "previewAndEditablePixelIdentical": len(cases), "clippedInkPixels": 0, "outsideChangedPixels": 0,
            "visibleOriginalLabelsAt4x": original_labels_at_4x, **({"monthlyGrid": grid} if grid else {})}


def check_packet(spec, directory):
    fitz.TOOLS.mupdf_warnings(reset=True)
    receipt = json.loads((directory / spec["receipt"]).read_text(encoding="utf-8"))
    assert receipt["kind"] == "arabiform-packet-custody" and receipt["version"] == 1
    roster = (directory / spec["roster"]).read_bytes()
    assert receipt["sources"]["roster"]["sha256"] == hashlib.sha256(roster).hexdigest()
    assert receipt["sources"]["roster"]["bytes"] == len(roster)
    with ZipFile(directory / spec["zip"]) as archive:
        assert archive.namelist() == [spec["member"]], "a flagged recipient entered the ZIP"
        data = archive.read(spec["member"])
    output, = receipt["outputs"]
    assert output["path"] == spec["member"] and output["rowNumber"] == 1
    assert output["sha256"] == hashlib.sha256(data).hexdigest() and output["bytes"] == len(data)
    assert len(output["documents"]) == len(spec["documents"])
    with fitz.open(stream=data) as packet:
        cover = packet[0]
        assert not list(cover.widgets()) and not cover.get_images()
        assert packet.xref_get_key(packet.pdf_catalog(), "AcroForm")[0] == "null"
        spans = [(bytes.fromhex(value.decode("ascii")).decode("utf-16"), operators)
                 for value, operators in COVER_SPAN.findall(cover.read_contents())]
        assert all(b" Tj" in operators for _, operators in spans), "blank packet cover text"
        expected_cells = spec["coverText"][:]
        evidence = []
        start = 2
        for index, (document, source_entry) in enumerate(zip(spec["documents"], receipt["sources"]["templates"], strict=True), 1):
            source = (directory / document["source"]).read_bytes()
            assert source_entry["sha256"] == hashlib.sha256(source).hexdigest() and source_entry["bytes"] == len(source)
            assert source_entry["title"] == document["title"] and source_entry["templateIndex"] == index
            with (fitz.open(stream=source) as original,
                  fitz.open(directory / document["editable"]) as editable,
                  fitz.open(directory / document["flattened"]) as flattened):
                assert len(original) == len(editable) == len(flattened) == source_entry["pageCount"]
                entry = {"templateIndex": index, "title": document["title"], "startPage": start, "pageCount": len(original)}
                assert output["documents"][index - 1] == entry
                expected_cells.extend([document["title"], str(start)])
                for offset, (before, filled, independent) in enumerate(zip(original, editable, flattened, strict=True)):
                    page = packet[start - 1 + offset]
                    image = render(page)
                    assert not list(page.widgets()), (index, offset, "assembled page kept a widget")
                    assert image == render(independent) == render(filled), (index, offset, "packet page changed independent 4x raster")
                    boxes = []
                    for widget in before.widgets():
                        if widget.field_name not in document["fields"]:
                            continue
                        box = (widget.rect * before.rotation_matrix * SCALE).irect
                        boxes.append((max(0, box.x0), max(0, box.y0), min(image[0], box.x1), min(image[1], box.y1)))
                    assert_same_outside(render(before), image, boxes, f"packet doc {index} page {offset + 1}")
                    streams = [packet.xref_stream(xref) for xref, name, _, _ in page.get_xobjects() if name.startswith("ArabiFormWidget")]
                    actual = [bytes.fromhex(value.decode("ascii")).decode("utf-16")
                              for stream in streams for value, operators in COVER_SPAN.findall(stream) if b" Tj" in operators]
                    if offset == 0:
                        assert set(document["visibleText"]) <= set(actual), (index, "packet lost logical Arabic or English widget text", actual)
                evidence.append(entry)
                start += len(original)
        assert [text for text, _ in spans] == expected_cells
        assert len(packet) == output["pageCount"] == start - 1
        cover_proof = check_cover_ink(cover, None)
        # The two title panels have separate ink in the heading band at 4×.
        width, _, pixels = render(cover)
        dark_heading = pixels[55 * 4 * width * CHANNELS:100 * 4 * width * CHANNELS:CHANNELS].translate(DARK_PIXELS)
        middle = width // 2
        panels = [sum(dark_heading[row + left:row + right].count(b"\x01") for row in range(0, len(dark_heading), width))
                  for left, right in ((0, middle), (middle, width))]
        assert min(panels) > 300, "the cover must show both heading panels"
        cover_proof["englishAndArabicHeadingInkAt4x"] = panels
    warnings = fitz.TOOLS.mupdf_warnings(reset=True)
    assert not warnings, f"packet: MuPDF emitted warnings: {warnings}"
    return {"member": spec["member"], "cover": cover_proof, "exactCoverText": expected_cells, "documents": evidence,
            "formPagesIdenticalAt4x": start - 2, "clippedInkPixels": 0, "outsideMappedWidgetChangedPixels": 0,
            "remainingWidgets": 0, "sourceAndOutputHashesMatch": True}


def check_m29_monochrome(spec, directory):
    def neutral(pixels, label):
        samples = pixels[2]
        assert samples[::3] == samples[1::3] == samples[2::3], f"{label}: non-neutral generated RGB pixels"

    def printed_page(page, label):
        pixels = render(page)
        neutral(pixels, label)
        width, height, samples = pixels
        white = (width, height, b"\xff" * len(samples))
        bounds, amount = ink_bounds(white, pixels, (0, 0, width, height))
        inset = min(bounds[0], bounds[1], width - bounds[2], height - bounds[3])
        assert amount > 500 and inset >= 16, (label, inset, amount)
        return pixels

    def check_qr(pixels, region, modules):
        width, _, samples = pixels
        size = len(modules)
        cell = (region[2] - region[0]) / (size + 8)
        count = 0
        for row in range(-4, size + 4):
            for column in range(-4, size + 4):
                x = int(region[0] + (column + 4.5) * cell)
                y = int(region[1] + (row + 4.5) * cell)
                offset = (y * width + x) * CHANNELS
                dark = 0 <= row < size and 0 <= column < size and modules[row][column]
                assert samples[offset:offset + CHANNELS] == (b"\x00" if dark else b"\xff") * CHANNELS
                count += int(0 <= row < size and 0 <= column < size)
        return count

    records = []
    for run in spec["runs"]:
        rotation = run["rotation"]
        with fitz.open(directory / run["editable"]) as editable, fitz.open(directory / run["plain"]) as plain, \
                fitz.open(directory / run["seal"]) as seal, fitz.open(directory / run["mark"]) as mark, \
                fitz.open(directory / run["qr"]) as qr, fitz.open(directory / run["combined"]) as combined:
            edited = printed_page(editable[0], run["editable"])
            assert edited == render(plain[0]), "M29 editable and flattened first record differ"
            assert len(plain) == len(seal) == len(mark) == len(qr) == len(combined) == 2
            for index, page in enumerate(plain):
                before = render(page)
                width, height = before[:2]
                seal_box = (36, 36, 36 + 126 * 4, 36 + 54 * 4)
                side = run["sizePt"] * 4
                qr_box = (width - 36 - side, height - 36 - side, width - 36, height - 36)
                seal_pixels = printed_page(seal[index], run["seal"])
                mark_pixels = printed_page(mark[index], run["mark"])
                qr_pixels = printed_page(qr[index], run["qr"])
                all_pixels = printed_page(combined[index], run["combined"])
                assert page.rotation == rotation == combined[index].rotation
                assert_same_outside(before, seal_pixels, [seal_box], run["seal"])
                assert_same_outside(before, qr_pixels, [qr_box], run["qr"])
                assert ink_bounds(before, seal_pixels, seal_box)[1] > 500
                traces = [span for span in mark[index].get_texttrace() if abs(span["opacity"] - run["opacity"]) < 0.005]
                assert traces and all(char[1] > 0 for span in traces for char in span["chars"]), run["mark"]
                rotation_matrix = mark[index].rotation_matrix
                for span in traces:
                    direction = fitz.Point(*span["dir"]) * rotation_matrix - fitz.Point(0, 0) * rotation_matrix
                    assert abs(math.degrees(math.atan2(-direction.y, direction.x)) - run["angle"]) < 0.1, run["mark"]
                mark_box = fitz.Rect(traces[0]["bbox"])
                for span in traces[1:]:
                    mark_box |= fitz.Rect(span["bbox"])
                mark_box *= mark[index].rotation_matrix * SCALE
                mark_region = (math.floor(mark_box.x0) - 4, math.floor(mark_box.y0) - 4,
                               math.ceil(mark_box.x1) + 4, math.ceil(mark_box.y1) + 4)
                assert 0 < mark_region[0] < mark_region[2] < width and 0 < mark_region[1] < mark_region[3] < height
                assert_same_outside(before, mark_pixels, [mark_region], run["mark"])
                assert ink_bounds(before, mark_pixels, mark_region)[1] > 1_000
                old_red, mark_red = before[2][::CHANNELS], mark_pixels[2][::CHANNELS]
                assert all(new <= 52 for old, new in zip(old_red, mark_red, strict=True) if old <= 32), "M29 watermark obscures dark text"
                assert_same_outside(before, all_pixels, [seal_box, mark_region, qr_box], run["combined"])
                assert not list(combined[index].widgets())
                assert not combined[index].get_images()
                records.append({"rotation": rotation, "row": index + 1, "qrModules": check_qr(all_pixels, qr_box, run["modules"][index])})
        for layout in run["layouts"]:
            with fitz.open(directory / layout["pdf"]) as imposed:
                assert len(imposed) == 2 and layout["coverPages"] == 1
                for page in imposed:
                    printed_page(page, layout["pdf"])
            check_imposition(layout, directory, verify_certificate=False)
        with fitz.open(directory / run["certificate"]) as certificate:
            assert len(certificate) == 1
            printed_page(certificate[0], run["certificate"])
            subject = json.loads(certificate.metadata["subject"])
            assert subject["colorSpace"] == "DeviceGray" and subject["monochromeProof"] is True
            assert subject["contrastRatios"] == run["contrastRatios"]
            assert subject["rosterName"] == "访客名单.csv"
            spans = [bytes.fromhex(value.decode("ascii")).decode("utf-16")
                     for value, _ in COVER_SPAN.findall(certificate[0].read_contents())]
            assert "DeviceGray print proof" in spans and "إثبات الطباعة بتدرج الرمادي" in spans, spans

    with fitz.open(directory / spec["packet"]) as packet:
        assert len(packet) == 3
        printed_page(packet[0], spec["packet"])
        for index, run in enumerate(spec["runs"], start=1):
            with fitz.open(directory / run["plain"]) as plain:
                assert render(packet[index]) == render(plain[0]), "M29 packet record differs from merged form"
    with fitz.open(directory / spec["colored"]["before"]) as source, fitz.open(directory / spec["colored"]["after"]) as filled:
        before, after = render(source[0]), render(filled[0])
        width = after[0]
        boxes = [tuple((widget.rect * filled[0].rotation_matrix * SCALE).irect) for widget in filled[0].widgets()
                 if widget.field_name in ("Name", "ID")]
        assert len(boxes) == 2 and any(ink_bounds(before, after, box)[1] for box in boxes)
        assert_same_outside(before, after, boxes, "M29 colored import and unmapped widget")
        for left, top, right, bottom in boxes:
            for y in range(top, bottom):
                slice_start = (y * width + left) * CHANNELS
                slice_end = (y * width + right) * CHANNELS
                neutral((right - left, 1, after[2][slice_start:slice_end]), "M29 mapped field on colored import")
        assert after[2][::3] != after[2][1::3], "M29 imported color disappeared"
    return {"records": records, "imposedSheets": 4, "mergeCovers": 4, "packetCovers": 1, "certificates": 2,
            "clippedInkPixels": 0, "outsideChangedPixels": 0, "nonNeutralGeneratedPixels": 0, "coloredStockPreserved": True}


def check_m30_lookup(spec, directory, cases):
    def digest_file(name):
        return hashlib.sha256((directory / spec[name]).read_bytes()).hexdigest()

    manifest = json.loads((directory / spec["receipt"]).read_text(encoding="utf-8"))
    hashes = {"templateSha256": digest_file("source"), "rosterSha256": digest_file("roster"),
              "lookupTableSha256": digest_file("lookup"), "mergedPdfSha256": digest_file("merged")}
    assert all(manifest[key] == value for key, value in hashes.items())
    join = {"primaryKeyColumn": "DeptCode", "lookupKeyColumn": "Code", "unmatchedPolicy": "block-unmatched",
            "trimWhitespace": False, "unmatchedKeysCount": 0}
    sheets = {"sheetName": spec["primarySheet"], "lookupSheetName": spec["lookupSheet"]}
    assert manifest["lookupJoin"] == join and all(manifest[key] == value for key, value in sheets.items())
    proof_rows = []
    with ZipFile(directory / spec["editable"]) as editable, ZipFile(directory / spec["flattened"]) as flattened, \
         fitz.open(directory / spec["merged"]) as merged:
        paths = [row["ID"] + ".pdf" for row in spec["rows"]]
        assert len(merged) == len(paths) and editable.namelist() == flattened.namelist() == paths
        for index, (row, path) in enumerate(zip(spec["rows"], paths)):
            for manifest_key, archive in [("entries", editable), ("flattenedEntries", flattened)]:
                receipt = manifest[manifest_key][index]
                assert receipt["filename"] == path and hashlib.sha256(archive.read(path)).hexdigest() == receipt["sha256"]
            with fitz.open(stream=editable.read(path)) as original, fitz.open(stream=flattened.read(path)) as printed:
                values = {widget.field_name: widget.field_value for widget in original[0].widgets()}
                assert values == {**row, "Keep": "KEEP 00109"}
                assert not list(printed[0].widgets()) and not list(merged[index].widgets())
                assert render(original[0]) == render(printed[0]) == render(merged[index])
            result = next(item for item in cases if item["label"] == "M30 joined roster " + row["ID"])
            assert result["outsideMappedWidgetChangedPixels"] == result["clippedInkPixels"] == 0
            joined_ink = [widget for widget in result["widgets"] if widget["field"] in ("Signatory", "Department")]
            assert len(joined_ink) == 2 and all(widget["inkPixelsAt4x"] > 0 and widget["minWidgetEdgeInsetAt4x"] >= 3 for widget in joined_ink)
            proof_rows.append({"values": values, "joinedWidgets": joined_ink})
    with fitz.open(directory / spec["certificate"]) as certificate:
        assert len(certificate) == 1 and not list(certificate[0].widgets())
        subject = json.loads(certificate.metadata["subject"])
        assert all(subject[key] == value for key, value in sheets.items())
        assert subject["lookupJoin"] == join and all(subject[key] == hashes[key] for key in ("rosterSha256", "lookupTableSha256"))
        page = certificate[0]
        text = [bytes.fromhex(value.decode("ascii")).decode("utf-16") for value, _ in COVER_SPAN.findall(page.read_contents())]
        assert all("SHA-256 " + value in text for value in hashes.values())
        assert all("Worksheet " + value in text for value in sheets.values())
        image = render(page)
        w, h, _ = image
        assert_same_outside((w, h, b"\xff" * (w * h * CHANNELS)), image,
                            [pixel_box(35, 35, page.rect.width - 35, page.rect.height - 35)], spec["certificate"])
    return {**hashes, **sheets, "lookupJoin": join, "rows": proof_rows, "clipPixels": 0,
            "outsideWidgetChangedPixels": 0, "certificateOutsideMarginPixels": 0, "editableFlattenedMergedIdenticalAt4x": True}


def check_m32_archive(spec, directory, cases):
    receipt = json.loads((directory / spec["receipt"]).read_text(encoding="utf-8"))
    paths = spec["paths"]
    assert receipt["plannedArchivePaths"] == [
        {"rowNumber": index, "path": path} for index, path in enumerate(paths, start=1)]
    assert all(item["reasons"] for item in receipt["pathSanitizations"])
    with ZipFile(directory / spec["editable"]) as editable, ZipFile(directory / spec["flattened"]) as flattened, \
         fitz.open(directory / spec["merged"]) as merged:
        assert editable.namelist() == flattened.namelist() == paths and len(merged) == len(paths)
        for index, path in enumerate(paths):
            archived, printed = editable.read(path), flattened.read(path)
            for key, data in [("entries", archived), ("flattenedEntries", printed)]:
                entry = receipt[key][index]
                assert entry["zipPath"] == path and entry["bytes"] == len(data)
                assert entry["sha256"] == hashlib.sha256(data).hexdigest()
            assert archived == (directory / f"m32-editable-{index + 1}.pdf").read_bytes()
            with fitz.open(stream=archived) as original, fitz.open(stream=printed) as flat:
                assert not list(flat[0].widgets()) and not list(merged[index].widgets())
                assert render(original[0]) == render(flat[0]) == render(merged[index])
            pixels = next(case for case in cases if case["label"] == f"M32 nested member {index + 1}")
            assert pixels["clippedInkPixels"] == pixels["outsideMappedWidgetChangedPixels"] == 0
    return {"paths": paths, "clipPixels": 0, "outsideWidgetChangedPixels": 0, "editableFlattenedMergedIdenticalAt4x": True}


def check_m33_statements(spec, directory):
    receipt = json.loads((directory / spec["receipt"]).read_text(encoding="utf-8"))
    roster = directory / spec["roster"]
    assert receipt["sources"]["rosterSha256"] == hashlib.sha256(roster.read_bytes()).hexdigest()
    assert receipt["kind"] == "arabiform-statement-pack" and receipt["colorSpace"] == "DeviceGray"
    with roster.open(encoding="utf-8-sig", newline="") as source:
        rows = dict(enumerate(csv.DictReader(source), 2))
    merged_path = directory / spec["merged"]
    assert receipt["mergedPdf"]["sha256"] == hashlib.sha256(merged_path.read_bytes()).hexdigest()
    assert receipt["mergedPdf"]["bytes"] == merged_path.stat().st_size
    descriptions = []
    insets = []
    rendered_pages = 0
    wrapped = 0
    mark_pixels = 0
    rtl_ltr_samples = {}
    fitz.TOOLS.mupdf_warnings(reset=True)
    with (ZipFile(directory / spec["zip"]) as archive, fitz.open(merged_path) as merged,
          fitz.open(directory / spec["plain"]) as control):
        assert archive.namelist() == [entry["filename"] for entry in receipt["documents"]]
        assert len(merged) == receipt["mergedPdf"]["pageCount"] == 4
        assert merged.xref_get_key(merged.pdf_catalog(), "AcroForm")[0] == "null"
        for entry, pages in zip(receipt["documents"], spec["pages"], strict=True):
            path = entry["filename"]
            assert "/" not in path and "\\" not in path
            item_bytes = archive.read(path)
            assert len(item_bytes) == entry["bytes"] and hashlib.sha256(item_bytes).hexdigest() == entry["sha256"]
            assert entry["firstMergedPage"] == rendered_pages + 1
            seen = []
            with fitz.open(stream=item_bytes) as statement, fitz.open(stream=item_bytes) as blank:
                assert len(statement) == len(pages) == entry["pageCount"]
                assert statement.xref_get_key(statement.pdf_catalog(), "AcroForm")[0] == "null"
                for index, (page, plan) in enumerate(zip(statement, pages, strict=True), 1):
                    assert abs(page.rect.width - 595.28) < 0.01 and abs(page.rect.height - 841.89) < 0.01
                    assert not list(page.widgets()) and not list(merged[rendered_pages].widgets())
                    image = render(page)
                    assert image == render(merged[rendered_pages]), (path, index, "merged/member pixel mismatch")
                    rendered_pages += 1
                    pixels = image[2]
                    assert pixels[::3] == pixels[1::3] == pixels[2::3], (path, index, "non-neutral print pixels")
                    stream = page.read_contents()
                    assert not re.search(rb"(?:^|\s)(?:rg|RG|k|K|cs|CS)(?=\s|$)", stream)
                    spans = [(bytes.fromhex(value.decode("ascii")).decode("utf-16"), operators)
                             for value, operators in COVER_SPAN.findall(stream)]
                    assert [value for value, _ in spans] == [text["value"] for text in plan["texts"]]
                    assert [value for value, _ in spans[-2:]] == [f"Page {index} of {len(statement)}",
                        f"صفحة {index} من {len(statement)}"]
                    assert all(any(value == header for value, _ in spans)
                               for header in ("Description", "الوصف", "Item Code", "رمز الصنف", "Qty",
                                              "الكمية", "Unit Price", "سعر الوحدة", "VAT %", "الضريبة %",
                                              "Line Total", "إجمالي البند"))
                    for xref in blank[index - 1].get_contents():
                        blank.update_stream(xref, COVER_SPAN.sub(b"", blank.xref_stream(xref)))
                    without_text = render(blank[index - 1])
                    placement_boxes = []
                    for (value, operators), text in zip(spans, plan["texts"], strict=True):
                        rect = text["rect"]
                        top = page.rect.height - rect["y"] - rect["height"]
                        box = pixel_box(rect["x"], top, rect["x"] + rect["width"], top + rect["height"])
                        bounds, count = ink_bounds(without_text, image, box)
                        assert count > 0 and b" Tj" in operators, (path, index, value)
                        inset = min(bounds[0] - box[0], bounds[1] - box[1], box[2] - bounds[2], box[3] - bounds[3])
                        assert inset >= 1, (path, index, value, bounds, box, "ink reached cell boundary")
                        insets.append(inset)
                        placement_boxes.append(box)
                        if value == spec["sample"]:
                            assert b"/StatementArabic" in operators and b"/StatementLatin" in operators
                            assert spec["plainSample"] in [bytes.fromhex(text.decode()).decode("utf-16")
                                    for text, _ in COVER_SPAN.findall(control[0].read_contents())]
                            control_image = render(control[0])
                            _, mark_pixels = ink_bounds(control_image, image, box)
                            assert mark_pixels > 0
                            assert_same_outside(control_image, image, [box], "M33 harakat control")
                            rtl_ltr_samples["rtl"] = (bounds[0] - box[0], box[2] - bounds[2])
                        if value.startswith("Notebook A5"):
                            rtl_ltr_samples["ltr"] = (bounds[0] - box[0], box[2] - bounds[2])
                        if text["lines"] > 1:
                            assert len(re.findall(rb"(?:^|\n)BT\n", operators)) == text["lines"]
                            wrapped += 1
                    assert_same_outside(without_text, image, placement_boxes, f"M33 {path} page {index}")
                    seen.extend(plan["sourceRowNumbers"])
                    # Compare ordered, contiguous row text to the input and a separate decimal oracle.
                    source_items = [rows[number] for number in plan["sourceRowNumbers"]]
                    line_count = len(seen) - len(source_items)
                    span_values = [value for value, _ in spans]
                    for item in source_items:
                        line_count += 1
                        assert item["Document ID"] == entry["documentId"]
                        price = Decimal(item["Unit Price"])
                        net = (Decimal(item["Qty"]) * price).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
                        vat = (net * Decimal(item["VAT %"]) / 100).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
                        sequence = [str(line_count), item["Description"], item["Item Code"], item["Qty"],
                                    f"{price:.2f}", f'{item["VAT %"]}%', f"{net + vat:.2f}"]
                        position = span_values.index(item["Description"])
                        assert span_values[position - 1:position + 6] == sequence
                        descriptions.append(item["Description"])
                assert seen == entry["sourceRowNumbers"] and len(seen) == entry["itemCount"]
                assert entry["lastMergedPage"] == rendered_pages
    assert descriptions == [row["Description"] for row in rows.values()]
    assert rtl_ltr_samples["rtl"][0] > rtl_ltr_samples["rtl"][1] + 20, rtl_ltr_samples
    assert rtl_ltr_samples["ltr"][1] > rtl_ltr_samples["ltr"][0] + 20, rtl_ltr_samples
    assert rendered_pages == 4 and wrapped and mark_pixels
    assert not fitz.TOOLS.mupdf_warnings(reset=True)
    return {"documents": len(receipt["documents"]), "pages": rendered_pages, "rows": len(descriptions),
            "checkedTextCells": len(insets), "minTextCellInsetAt4x": min(insets), "clippedInkPixels": 0,
            "outsideChangedPixels": 0, "nonNeutralPixels": 0, "harakatChangedPixels": mark_pixels,
            "wrappedDescriptions": wrapped, "mergedPagesPixelIdentical": rendered_pages, "exactBilingualFooters": rendered_pages}


def check_m34_prepress(spec, directory):
    with fitz.open(directory / spec["marked"]) as marked, fitz.open(directory / spec["without"]) as without:
        assert len(marked) == len(without) == 2
        widget = next(widget for widget in marked[0].widgets() if widget.field_name == "Name")
        box = tuple((widget.rect * SCALE).irect)
        first, second = render(marked[0]), render(without[0])
        assert_same_outside(first, second, [box], "M34 Arabic mark comparison")
        bounds, pixels = ink_bounds(second, first, box)
        assert pixels > 100 and min(bounds[0] - box[0], bounds[1] - box[1], box[2] - bounds[2], box[3] - bounds[3]) >= 3
        assert render(marked[1]) == render(without[1])
        assert spec["paintedZeroAdvanceMarkGlyphs"] > 0
        assert spec["rotatedPage"] == marked[1].rotation == 90
    with fitz.open(directory / spec["mixed"]) as mixed:
        assert len(mixed) == 2 and mixed[1].rotation == 90
        for page in mixed:
            assert list(page.widgets())
        fields = {widget.field_name: widget.field_value for widget in mixed[0].widgets()}
        for token, name in zip(spec["tokens"], ("Price", "Code", "Code"), strict=True):
            assert "\u2068" + token + "\u2069" in fields[name]
    return {**spec, "harakatChangedPixels": pixels, "clippedInkPixels": 0, "outsideChangedPixels": 0}


def check_m35_ledger(spec, directory):
    audit = json.loads((directory / spec["audit"]).read_text(encoding="utf-8"))
    index = directory / spec["pdf"]
    assert audit["artifacts"]["pdf"]["sha256"] == hashlib.sha256(index.read_bytes()).hexdigest()
    assert audit["recordCount"] == spec["recordCount"] == len(audit["rows"])
    assert audit["unsigned"] and spec["harfBuzzMarkGlyphs"] > 0
    assert [batch["name"] for batch in audit["batches"]] == spec["batchNames"]
    all_spans, drawn_rows, minimum_gap = [], 0, math.inf
    with fitz.open(index) as doc:
        assert len(doc) >= 2
        assert [batch["name"] for batch in json.loads(doc.metadata["subject"])["batches"]] == spec["batchNames"]
        for page in doc:
            contents = page.read_contents()
            assert re.search(rb"(?m)^W\*?\s*$", contents) is None
            spans = [bytes.fromhex(value.decode("ascii")).decode("utf-16")
                     for value, operators in COVER_SPAN.findall(contents) if b" Tj" in operators]
            all_spans += spans
            assert "Master Custody Index" in spans and "فهرس الحيازة الموحَّد" in spans
            assert "Unsigned archive index." in spans and "Issuer authenticity requires separate evidence." in spans
            assert "فهرس أرشيف غير موقّع." in spans
            rule_y = sorted(round(drawing["rect"].y0) for drawing in page.get_drawings() if drawing["type"] == "s")
            assert rule_y[:3] == [70, 175, 202] and rule_y[-1] <= 778
            width, _, pixels = render(page, annots=False)
            dark = pixels[::CHANNELS].translate(DARK_PIXELS)

            def count(bounds):
                x0, y0, x1, y1 = pixel_box(*bounds)
                return sum(dark[y * width + x0:y * width + x1].count(b"\x01") for y in range(y0, y1))

            active = [(40, 37, 555.28, 200), (40, 793, 555.28, 809)]
            assert count((40, 37, 297, 66)) > 500 and count((297, 37, 555.28, 66)) > 500
            for top, bottom in zip(rule_y[2:-1], rule_y[3:]):
                main = [
                    (44, top + 5, 76, top + 25), (85.75, top + 5, 362.25, bottom - 29),
                    (372, top + 5, 427, top + 25), (435.75, top + 5, 550.28, top + 42),
                ]
                digest = [(43.75, bottom - 28, 551.53, bottom - 4)]
                assert all(count(rect) > 20 for rect in main + digest)
                assert count((440, top + 6, 551, top + 19)) > 20
                assert count((440, top + 19, 551, top + 31)) > 20
                active.extend(main + digest)
                drawn_rows += 1
                left, first, right, last = pixel_box(40, top + 1, 555.28, bottom - 1)
                ink_rows = [y for y in range(first, last) if dark[y * width + left:y * width + right].find(b"\x01") >= 0]
                assert ink_rows
                minimum_gap = min(minimum_gap, ink_rows[0] - top * 4, bottom * 4 - ink_rows[-1] - 1)
            assert sum(count(rect) for rect in active) == dark.count(b"\x01"), "M35 dark ink outside intended cells"
        assert drawn_rows == len(spec["batchNames"])
        assert [text for text in all_spans if re.fullmatch(r"[0-9a-f]{64}", text)] == spec["templateSha256s"]
        assert spec["visibleMixedName"] in all_spans and spec["unsupportedName"] not in all_spans
        assert "[Exact name in audit JSON]" in all_spans
        assert minimum_gap >= 12, "M35 ink too close to a row boundary"
        return {"pages": len(doc), "bilingualBatchRows": drawn_rows, "logicalRecords": spec["recordCount"],
                "fullTemplateHashes": len(spec["templateSha256s"]), "harfBuzzMarkGlyphs": spec["harfBuzzMarkGlyphs"],
                "minimumRowBoundaryInsetAt4x": minimum_gap, "clippedInkPixels": 0}


def check_commercial_pdf(spec, directory):
    pdf = directory / spec["pdf"]
    assert hashlib.sha256(pdf.read_bytes()).hexdigest() == spec["sha256"], spec["pdf"]
    language = spec.get("language", "zh" if spec["chinese"] else "en")
    proof = {"id": spec["id"], "variant": spec["variant"], "sha256": spec["sha256"], "glyphs": 0,
             "clippedPixels": 0, "missingGlyphs": 0, "imageStamps": 0, "templateLanguage": language}
    with fitz.open(pdf) as document:
        assert len(document) == len(spec["layout"]["pages"]) == 1, spec["pdf"]
        page = document[0]
        assert math.isclose(page.rect.width, 595.28, abs_tol=0.01) and math.isclose(page.rect.height, 841.89, abs_tol=0.01), spec["pdf"]
        assert not list(page.widgets()), (spec["pdf"], "commercial output should be printable")
        printable = fitz.Rect(12, 12, page.rect.width - 12, page.rect.height - 12)
        actual = " ".join(page.get_text().split())
        for text in spec["expectedText"]:
            assert text in actual, (spec["pdf"], text, actual)
        if language != "ar":
            assert not re.search(r"[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufeff]", actual), spec["pdf"]
        if not spec["chinese"]:
            assert not re.search(r"[\u3400-\u9fff]", actual), spec["pdf"]
        assert not any(placeholder in actual for placeholder in ("N/A", "____", "undefined", "—", "\u25a1", "\ufffd")), spec["pdf"]
        if spec["variant"] == "minimal":
            assert not re.search(r"(?<![\d.,])0\.00(?![\d.])", actual), spec["pdf"]
            assert all(field not in actual for field in ("Tax ID", "统一社会信用代码", "Housing allowance", "住房津贴", "Tax rate", "税率")), spec["pdf"]
            if spec.get("appreciation"):
                assert not any(value in actual for value in ("00123", "12.5", "Certificate number", "رقم الشهادة", "证书编号")), spec["pdf"]
        assert bool(page.search_for(spec["expectedText"][0])), spec["pdf"]
        proof["subjectTopPt"] = min(box.y0 for box in page.search_for(spec["expectedText"][0]))

        # Render the actual page and preserve a clear 12 pt edge at 4x.
        pix = page.get_pixmap(matrix=SCALE, colorspace=fitz.csRGB, alpha=False)
        stride, margin = pix.width * CHANNELS, 48
        pixels = pix.samples
        white_row = bytes([255]) * stride
        assert pixels[:stride * margin] == pixels[-stride * margin:] == white_row * margin, spec["pdf"]
        white_edge = bytes([255]) * (margin * CHANNELS)
        for row in range(margin, pix.height - margin):
            assert pixels[row * stride:row * stride + len(white_edge)] == white_edge, spec["pdf"]
            assert pixels[(row + 1) * stride - len(white_edge):(row + 1) * stride] == white_edge, spec["pdf"]
        assert pixels.count(255) < len(pixels), (spec["pdf"], "empty raster")
        assert all(not re.search(rb"(?:^|\s)W\*?(?=\s|$)", document.xref_stream(xref)) for xref in page.get_contents()), spec["pdf"]

        for span in page.get_texttrace():
            if span["type"] != 0:
                continue
            for code, glyph, _, bbox in span["chars"]:
                if code > 0 and chr(code).isspace():
                    continue
                assert glyph > 0 and (language == "ar" or (code > 0 and code != 0xfffd)), (spec["pdf"], code, glyph)
                assert printable.contains(fitz.Rect(bbox)), (spec["pdf"], "ink outside safe area", bbox)
                proof["glyphs"] += 1
        assert proof["glyphs"], spec["pdf"]
        if spec["chinese"]:
            programs = [document.extract_font(font[0])[-1] for font in page.get_fonts()]
            assert any(hashlib.sha256(program).hexdigest() == spec["cjkFontSha256"] for program in programs), spec["pdf"]

        images = page.get_image_info(xrefs=True)
        assert len(images) == int("image" in spec), spec["pdf"]
        stamp_boxes = [element["bounds"] for element in spec["layout"]["pages"][0]["elements"] if element["kind"] == "stamp"]
        assert len(stamp_boxes) == int(spec["slot"] or "image" in spec), spec["pdf"]
        if spec["slot"]:
            frames = [path["rect"] for path in page.get_drawings()
                      if any(char.isdigit() and char != "0" for char in (path.get("dashes") or "").split("]")[0])]
            assert frames, (spec["pdf"], "blank slot lacks a dashed frame")
            assert all(printable.contains(frame) for frame in frames), spec["pdf"]
            proof["stampTopPt"] = min(frame.y0 for frame in frames)
        if "image" in spec:
            image = spec["image"]
            box = fitz.Rect(images[0]["bbox"])
            assert printable.contains(box), (spec["pdf"], "stamp crosses the edge")
            assert images[0]["width"] == image["widthPx"] and images[0]["height"] == image["heightPx"], spec["pdf"]
            assert math.isclose(box.width / box.height, image["widthPx"] / image["heightPx"], abs_tol=0.0001), spec["pdf"]
            diameter = max(box.width, box.height) * 25.4 / 72
            assert math.isclose(diameter, image["diameterMm"], abs_tol=0.001), (spec["pdf"], diameter)
            gstate_kind, gstate = document.xref_get_key(page.xref, "Resources/ExtGState")
            if gstate_kind == "xref":
                gstate = document.xref_object(int(gstate.split()[0]))
            blend_names = re.findall(r"/([\w-]+)\s*<<[^>]*?/BM\s*/Multiply(?=\s|>)", gstate)
            stream = b"\n".join(document.xref_stream(xref) for xref in page.get_contents())
            assert any(re.search(rb"/" + name.encode("ascii") + rb"\s+gs\b", stream) for name in blend_names), spec["pdf"]
            mark = page.get_pixmap(matrix=SCALE, clip=box, colorspace=fitz.csRGB, alpha=False).samples
            assert any(red > green + 35 and red > blue + 35
                       for red, green, blue in zip(mark[0::3], mark[1::3], mark[2::3])), spec["pdf"]
            proof["imageStamps"] = 1
            proof["diameterMm"] = round(diameter, 4)
        proof["pageSizePt"] = [page.rect.width, page.rect.height]
    return proof


def check_p3_payroll(spec, directory):
    label = spec["label"]
    assert check_mena_original_text(directory / spec["before"], spec["notices"]) == 2, label
    with fitz.open(directory / spec["after"]) as editable, fitz.open(directory / spec["printed"]) as printed:
        assert len(editable) == len(printed) == 1, label
        fields = {widget.field_name: widget.field_value for widget in editable[0].widgets()}
        for key, value in {**spec["totals"], "EmployeeID": spec["employeeId"]}.items():
            assert fields[key] == value, (label, key, fields[key], value)
        assert fields.keys().isdisjoint({"NationalID", "IBAN", "NetPay"}), label
        page = printed[0]
        assert not list(page.widgets()) and render(editable[0]) == render(page), label
        content = " ".join(page.get_text().split())
        assert all(value not in content and value not in fields.values() for value in spec["privateInputs"]), label
        for amount in set(spec["totals"].values()) | {spec["employeeId"]}:
            assert page.search_for(amount), (label, amount, "value missing from print")
        safe_box = fitz.Rect(12, 12, page.rect.width - 12, page.rect.height - 12)
        glyphs = 0
        for span in page.get_texttrace():
            if span["type"] != 0:
                continue
            for code, glyph, _, bbox in span["chars"]:
                if code > 0 and chr(code).isspace():
                    continue
                assert glyph > 0 and safe_box.contains(fitz.Rect(bbox)), (label, code, glyph, bbox)
                glyphs += 1
        assert glyphs > 0, label
    return {"label": label, "totals": spec["totals"], "employeeId": spec["employeeId"], "glyphs": glyphs,
            "missingGlyphs": 0, "editableAndPrintedPixelsIdenticalAt4x": True, "bankAndIdentityFieldsInPdf": 0}


def main():
    default_manifest = Path("test-results/pdf-pixels/manifest.json").resolve()
    arguments = argparse.ArgumentParser(description=__doc__)
    arguments.add_argument("manifest", nargs="?", type=Path, default=default_manifest)
    path = arguments.parse_args().manifest.resolve()
    manifest = json.loads(path.read_text(encoding="utf-8-sig"))
    assert manifest["cases"], "the pixel verification manifest has no cases"
    mena_starters = manifest.get("menaStarterProofs", [])
    expected_starters = {"receipt-voucher", "tax-invoice", "quotation", "hr-certificate", "attendance-sheet", "leave-request",
                         "eosb-settlement", "delivery-note", "purchase-order", "salary-payslip"}
    assert isinstance(mena_starters, list), "expected a list of MENA starter proofs"
    starter_ids = {spec["id"] for spec in mena_starters}
    assert len(starter_ids) == len(mena_starters) and starter_ids <= expected_starters, "unknown or repeated MENA starter proof"
    if path == default_manifest:
        assert starter_ids == expected_starters, "expected all ten distinct MENA originals and filled starters"
    snapshots = {case["before"] for case in manifest["cases"]}
    snapshots.update(case["designer"]["source"] for case in manifest["cases"] if case.get("designer"))
    for filename in snapshots:
        source = path.parent / filename
        if re.fullmatch(r"source-[0-9a-f]{64}\.pdf", source.name):
            sha256 = hashlib.sha256(source.read_bytes()).hexdigest()
            assert source.name == f"source-{sha256}.pdf", f"source snapshot hash changed: {filename}"
    results = [check_case(case, path.parent) for case in manifest["cases"]]
    merged = sum(check_merged(manifest[key], path.parent) for key in ("merged", "mixedMerged", "m4Merged") if manifest.get(key))
    covered = [check_covered_merge(spec, path.parent) for spec in manifest.get("coveredMerged", [])]
    zipped = check_zip(manifest["choiceZip"], path.parent) if manifest.get("choiceZip") else 0
    watermarks = [check_watermark(spec, path.parent) for spec in manifest.get("watermarkProofs", [])]
    qr_proofs = [check_qr_stamp(spec, path.parent) for spec in manifest.get("qrProofs", [])]
    imposition_proofs = [check_imposition(spec, path.parent) for spec in manifest.get("impositionProofs", [])]
    m24_proofs = [check_imposition(spec, path.parent) for spec in manifest.get("m24Proofs", [])]
    studio_proofs = [check_studio(spec, path.parent) for spec in manifest.get("studioProofs", [])]
    mena_starter_proofs = [check_mena_starter(spec, path.parent, results) for spec in mena_starters]
    commercial_proofs = [check_commercial_pdf(spec, path.parent) for spec in manifest.get("commercialProofs", [])]
    if commercial_proofs:
        templates = {proof["id"] for proof in commercial_proofs}
        certificates = {"ar-certificate-appreciation", "en-certificate", "zh-appreciation"}
        assert certificates <= templates and len(templates) == 11 and len(commercial_proofs) == 44
        for template in templates:
            layouts = {proof["variant"]: proof for proof in commercial_proofs if proof["id"] == template}
            assert set(layouts) == {"minimal", "full-hidden", "full-slot", "full-image"}, template
            if template in certificates:
                assert layouts["minimal"]["stampTopPt"] < layouts["full-slot"]["stampTopPt"], (template, "empty fields did not compact")
            else:
                assert layouts["minimal"]["subjectTopPt"] < layouts["full-hidden"]["subjectTopPt"], (template, "empty fields did not compact")
    nitaqat = manifest.get("nitaqatSummaryProof")
    nitaqat_summary = check_mena_original_text(path.parent / nitaqat["before"], nitaqat["labels"]) if nitaqat else None
    payroll_proofs = [check_p3_payroll(spec, path.parent) for spec in manifest.get("p3PayrollProofs", [])]
    m20 = check_m20_proof(manifest["m20Proof"], path.parent) if "m20Proof" in manifest else None
    packet = check_packet(manifest["packetProof"], path.parent) if "packetProof" in manifest else None
    m27 = check_batch_diff_summary(manifest["m27Summary"], path.parent) if manifest.get("m27Summary") else None
    m28 = [check_m28_seal(spec, path.parent) for spec in manifest.get("m28Proofs", [])]
    m29 = check_m29_monochrome(manifest["m29Proof"], path.parent) if "m29Proof" in manifest else None
    m30 = check_m30_lookup(manifest["m30Proof"], path.parent, results) if "m30Proof" in manifest else None
    m32 = check_m32_archive(manifest["m32Proof"], path.parent, results) if "m32Proof" in manifest else None
    m33 = check_m33_statements(manifest["m33Proof"], path.parent) if "m33Proof" in manifest else None
    m34 = check_m34_prepress(manifest["m34Proof"], path.parent) if "m34Proof" in manifest else None
    m35 = check_m35_ledger(manifest["m35Proof"], path.parent) if "m35Proof" in manifest else None
    r2_merged = check_r2_merged(manifest["r2Merged"], path.parent) if "r2Merged" in manifest else None
    inks = [item["minWidgetEdgeInsetAt4x"] for result in results for item in result["widgets"] if item["minWidgetEdgeInsetAt4x"] is not None]
    summary = {
        "engine": f"PyMuPDF {fitz.__version__}", "scale": 4, "cases": results, "mergedPagesPixelIdentical": merged,
        "flattenedZipPagesPixelIdentical": zipped,
        "coveredMerged": covered, "watermarkProofs": watermarks, "qrProofs": qr_proofs, "impositionProofs": imposition_proofs,
        "studioProofs": studio_proofs,
        "menaStarterProofs": mena_starter_proofs,
        **({"commercialProofs": commercial_proofs} if commercial_proofs else {}),
        **({"nitaqatSummaryVisibleLabelsAt4x": nitaqat_summary} if nitaqat_summary is not None else {}),
        **({"p3PayrollProofs": payroll_proofs} if payroll_proofs else {}),
        "m24Proofs": m24_proofs,
        **({"m20Proof": m20} if m20 else {}),
        **({"packetProof": packet} if packet else {}),
        **({"m27Summary": m27} if m27 else {}),
        **({"m28Proofs": m28} if m28 else {}),
        **({"m29Proof": m29} if m29 else {}),
        **({"m30Proof": m30} if m30 else {}),
        **({"m32Proof": m32} if m32 else {}),
        **({"m33Proof": m33} if m33 else {}),
        **({"m34Proof": m34} if m34 else {}),
        **({"m35Proof": m35} if m35 else {}),
        **({"r2Merged": r2_merged} if r2_merged else {}),
        "minWidgetEdgeInsetAt4x": min(inks) if inks else None,
        "leadingZeros": manifest.get("leadingZeros", {}), "m2Templates": manifest.get("m2Templates", []),
        "publicTemplates": manifest.get("publicTemplates", []),
    }
    path.with_name(f"{path.stem}-verification.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{summary['engine']}: {len(results)} fills, {len(inks)} ink-bearing widgets, 0 clipped ink pixels, 0 changed pixels outside mapped widgets, {merged} identical merged pages, {zipped} identical flattened ZIP pages.")
    if r2_merged:
        print(f"R2: {r2_merged['pagesPixelIdenticalAt4x']} identical mixed-language pages at 4x, "
              f"rotations {r2_merged['rotations']}, 0 orphan widgets, no AcroForm and 0 missing mixed glyphs.")
    designed = [item["designer"] for item in results if "designer" in item]
    if m35:
        print(f"M35: {m35['pages']} pages, {m35['bilingualBatchRows']} bilingual batch rows, {m35['fullTemplateHashes']} exact template digests, "
              f"{m35['harfBuzzMarkGlyphs']} HarfBuzz mark glyphs and 0 clipped ink pixels at 4x.")
    if designed:
        print(f"Field designer: {len(designed)} authored fills, exact viewport rectangles, identical original page graphics, 0 changed pixels outside drawn fields.")
    if covered:
        cover_pages = sum(len(item["coverPages"]) for item in covered)
        row_pages = sum(item["rowPagesPixelIdentical"] for item in covered)
        verified_rows = sum(item["verifiedIndexRows"] for item in covered)
        print(f"Cover exports: {cover_pages} covers with 0 clipped pixels, {verified_rows} exact index rows, {row_pages} identical form pages with and without a cover.")
        custody_footers = sum("custodyFooter" in page for item in covered for page in item["coverPages"])
        if custody_footers:
            print(f"Custody: {custody_footers} cover footers with exact hash prefixes and visible ink at 4x.")
    if watermarks:
        pages = sum(len(proof["pages"]) for proof in watermarks)
        print(f"Watermarks: {pages} stamped pages with visible ink, 0 clipped pixels, and original dark ink preserved.")
    if qr_proofs:
        stamped = [page for proof in qr_proofs for page in proof["pages"]]
        checked_modules = sum(page["verifiedModules"] for page in stamped)
        print(f"QR: {len(stamped)} identical merged/ZIP stamped pages, {checked_modules} exact modules, 4-module quiet zones, 0 clipped or outside-change pixels.")
    if imposition_proofs:
        sheets = [sheet for proof in imposition_proofs for sheet in proof["sheets"]]
        print(f"2-up: {len(sheets)} A4 sheets, {sum(len(sheet['records']) for sheet in sheets)} vector stamped records "
              f"with exact QR rasters, {sum(sheet['cutLines'] for sheet in sheets)} cut lines, 0 outside ink.")
    if studio_proofs:
        print(f"Template studio: {len(studio_proofs)} bilingual one-page designs with four clear 72 pt QR corners, "
              "9 pt vertical print margins, and both Arabic and English fills.")
    if mena_starter_proofs:
        grid_note = "a 31-day printed grid, " if any("monthlyGrid" in item for item in mena_starter_proofs) else ""
        print(f"MENA starters: {len(mena_starter_proofs)} bilingual A4 forms, {sum(item['filledRows'] for item in mena_starter_proofs)} exact rows, "
              f"{sum(item['widgetsWithInk'] for item in mena_starter_proofs)} ink-bearing widgets, {grid_note}"
              "identical preview, editable and printed pages and 0 clipped or outside-change pixels at 4x.")
    if commercial_proofs:
        print(f"P2/P2.5 commercial: {len(commercial_proofs)} A4 PDFs across 11 Arabic, English and Chinese templates, "
              f"{sum(proof['glyphs'] for proof in commercial_proofs)} checked glyphs and 11 user-image stamps, "
              "exact text, compact optional fields, 0 clipping and 0 missing glyphs at 4x.")
    if m24_proofs:
        sheets = [sheet for proof in m24_proofs for sheet in proof["sheets"]]
        print(f"M24: {len(sheets)} imposed A4 sheets, {sum(len(sheet['records']) for sheet in sheets)} A6 records, "
              f"{sum(sheet['cutLines'] for sheet in sheets)} disjoint vector trim lines, two one-page bilingual certificates with exact SHA-256, and 0 outside ink.")
    if any("redactedFields" in item for item in results):
        print("M25: exact masked Arabic and ID values and appearance text, 0 concealed prefix matches, 0 clipping, identical flattened pixels at 4x.")
    if m20:
        print(f"M20: {len(m20['pages'])} preview/ZIP/merged seal pages (including rotated UserUnit 2), Eastern ٠٠١٢٣ and Western 00123, "
              "custom typography, unchanged QR modules, 0 widget overlap, and both collisions blocked.")
    if packet:
        print(f"M21: {len(packet['documents'])} exact bilingual packet index entries, {packet['formPagesIdenticalAt4x']} individually matched form pages at 4x, "
              "Arabic with harakat and English preserved, 0 clipped/outside pixels, 0 widgets and exact SHA-256.")
    conditional = [case for case in results if "ruleApplied" in case and not case.get("migratedPreset")]
    if conditional:
        widgets = sum(len(case["widgets"]) for case in conditional)
        print(f"M22: {len(conditional)} conditional fills and {widgets} widgets with exact Arabic/checkbox values, "
              "active appearances, 0 clipped pixels and 0 outside changes at 4x.")
    migrated = [case for case in results if case.get("migratedPreset")]
    if migrated:
        widgets = sum(len(case["widgets"]) for case in migrated)
        assert len(migrated) == 2 and widgets == 8, "expected two migrated 2027 offer records with four mapped fields each"
        print(f"M23: {len(migrated)} 2027 offers filled via the migrated v11 preset, {widgets} widgets with exact values and "
              "active appearances, 0 clipped pixels and 0 outside changes at 4x.")


    if m27:
        print(f"M27: one summary page, {len(m27['bilingualBands'])} bilingual lines with 4x ink and 0 clipping, "
              f"{m27['minPageEdgeInsetAt4x']} px minimum edge inset, and {m27['reprint']['savingsPercent']}% sheet savings.")
    if m28:
        print(f"M28: {sum(len(proof['pages']) for proof in m28)} rectangular, rounded, and circular seal pages at 4x, "
              "0 clipped ink pixels, 0 widget overlap pixels, 0 changed QR pixels.")
    if m29:
        print(f"M29: {len(m29['records'])} Arabic/Latin records, {m29['imposedSheets']} imposed sheets, "
              f"{m29['mergeCovers'] + m29['packetCovers']} covers and {m29['certificates']} certificates at 4x. "
              "0 non-neutral generated pixels, 0 clipped or outside-change pixels, colored stock preserved.")
    if m30:
        print(f"M30: {len(m30['rows'])} joined rows with exact Arabic department/signatory values and source hashes, "
              "0 clipped or outside-change pixels, byte-verified ZIP/merged/certificate and identical record pixels at 4x.")
    if m32:
        print(f"M32: {len(m32['paths'])} nested paths with verified PDF hashes and identical editable, flattened, and merged pixels at 4x.")
    if m33:
        print(f"M33: {m33['rows']} exact line items on {m33['pages']} pixel-identical merged/member A4 pages with bilingual footers, "
              f"{m33['checkedTextCells']} ink-bearing cells, {m33['harakatChangedPixels']} changed pixels in the harakat comparison, "
              "0 clipped, 0 outside-change and 0 non-neutral print pixels at 4x.")
    if m34:
        print(f"M34: {m34['paintedHarfBuzzGlyphs']} HarfBuzz glyphs from the verified full font, "
              f"{m34['harakatChangedPixels']} changed pixels in the mark comparison, "
              f"{len(m34['tokens'])} mixed tokens, 0 clipped and 0 outside-change pixels at 4x.")


if __name__ == "__main__":
    # Keep the report UTF-8 even when console output uses a legacy Windows encoding.
    sys.stdout.reconfigure(errors="backslashreplace")
    main()
