# Local PDF fonts

The existing Noto Naskh Arabic Regular and Noto Sans Regular files come from the upstream releases listed in the ArabiForm notices. [Third-party notices](../../THIRD_PARTY_NOTICES.md)

`NotoSansSC-Subset-Regular.ttf` is the ArabiForm CJK Regular derivative of the local Windows copy of `NotoSansSC-VF.ttf` (17,773,244 bytes, version 2.04). It has static Regular weight 400 and TrueType outlines. Its 4,008 mapped code points include all 3,755 GB2312 Level-1 ideographs, printable ASCII, common commercial punctuation and currency symbols, uppercase RMB characters, and selected Chinese surname and given-name characters.

The input font has SHA-256 `763146584cf0710223441356b4395e279021b0806c196614377a7a0174ae074a`. The build preserves its copyright and designer metadata. Adobe's Reserved Font Name is `Source`. The complete SIL Open Font License 1.1 and matching Adobe copyright notice ship with the derivative. [NotoSansSC-OFL.txt](NotoSansSC-OFL.txt)

## Rebuild

Run the command from the repository root with Python and fontTools 4.61.1.

```powershell
python scripts/build-cjk-subset-font.py
```

The default input is `C:\Windows\Fonts\NotoSansSC-VF.ttf`. Pass `--source` to use a file with the same SHA-256 or `--output` to write a verification copy. The script prints the output byte count and SHA-256. It preserves the input font's header timestamps for byte-identical rebuilds.

The checked-in font is 1,134,788 bytes with SHA-256 `057ba6f08762afef56fe953c791f869c763b00b450604acdba1e44833a1c60e9`.

The web controller loads this font through the same-origin dynamic module `virtual:arabiform/fonts-cjk` for Chinese commercial PDFs. The PDF engine embeds the built font with `subset: false` to preserve its glyph IDs and text extraction.
