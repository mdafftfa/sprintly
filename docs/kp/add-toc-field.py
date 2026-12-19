"""Ubah paragraf TOCPlaceholder menjadi field Table of Contents Word.

Daftar isi dibuat sebagai content control galeri "Table of Contents" berisi
field TOC dengan bookmark _Toc pada setiap heading dan field PAGEREF untuk
nomor halaman. Nama halaman diambil dari teks cache yang ditulis build-docx.cjs.

Penggunaan:
    python3 docs/kp/add-toc-field.py docs/kp/Buku-KP-3124510006.docx
"""

from __future__ import annotations

import os
import re
import sys
import zipfile
from xml.sax.saxutils import escape

TOC_STYLES = {
    1: (
        0,
        '<w:b/><w:bCs/><w:sz w:val="20"/><w:szCs w:val="20"/>',
        20,
    ),
    2: (
        280,
        '<w:b w:val="0"/><w:bCs w:val="0"/><w:sz w:val="19"/><w:szCs w:val="19"/>',
        19,
    ),
    3: (
        560,
        '<w:b w:val="0"/><w:bCs w:val="0"/><w:sz w:val="19"/><w:szCs w:val="19"/>',
        19,
    ),
}

STYLE_XML = "".join(
    f'<w:style w:type="paragraph" w:styleId="TOC{level}"><w:name w:val="toc {level}"/>'
    f'<w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="39"/>'
    f'<w:unhideWhenUsed w:val="1"/><w:pPr><w:tabs><w:tab w:val="right" w:leader="dot" w:pos="6123"/></w:tabs>'
    f'<w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/>'
    f'<w:ind w:left="{TOC_STYLES[level][0]}" w:firstLine="0"/><w:jc w:val="left"/></w:pPr>'
    f'<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/>'
    f'{TOC_STYLES[level][1]}<w:rtl w:val="0"/></w:rPr></w:style>'
    for level in (1, 2, 3)
)

RUN_FONT = '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/>'


def text_of(fragment: str) -> str:
    return "".join(re.findall(r"<w:t[^>]*>([^<]*)</w:t>", fragment))


def build_toc(entries: list[tuple[int, str, str]]) -> str:
    paragraphs: list[str] = []
    total = len(entries)
    for index, (level, title, page) in enumerate(entries):
        indent, run_props, _ = TOC_STYLES[level]
        anchor = f"_Toc{90000001 + index}"
        ppr = (
            f'<w:pPr><w:pStyle w:val="TOC{level}"/>'
            '<w:tabs><w:tab w:val="right" w:leader="dot" w:pos="6123"/></w:tabs>'
            '<w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/>'
            f'<w:ind w:left="{indent}" w:firstLine="0"/><w:jc w:val="left"/></w:pPr>'
        )
        rpr = f"<w:rPr>{RUN_FONT}{run_props}<w:rtl w:val=\"0\"/></w:rPr>"
        prefix = ""
        if index == 0:
            prefix = (
                '<w:r><w:fldChar w:fldCharType="begin" w:dirty="true"/></w:r>'
                '<w:r><w:instrText xml:space="preserve"> TOC \\o "1-3" \\h \\z \\u </w:instrText></w:r>'
                '<w:r><w:fldChar w:fldCharType="separate"/></w:r>'
            )
        suffix = '<w:r><w:fldChar w:fldCharType="end"/></w:r>' if index == total - 1 else ""
        hyperlink = (
            f'<w:hyperlink w:anchor="{anchor}" w:history="1">'
            f'<w:r>{rpr}<w:t xml:space="preserve">{escape(title)}</w:t></w:r>'
            f'<w:r>{rpr}<w:tab/></w:r>'
            '<w:r><w:fldChar w:fldCharType="begin"/></w:r>'
            f'<w:r><w:instrText xml:space="preserve"> PAGEREF {anchor} \\h </w:instrText></w:r>'
            '<w:r><w:fldChar w:fldCharType="separate"/></w:r>'
            f'<w:r>{rpr}<w:t>{escape(page)}</w:t></w:r>'
            '<w:r><w:fldChar w:fldCharType="end"/></w:r>'
            "</w:hyperlink>"
        )
        paragraphs.append(f"<w:p>{ppr}{prefix}{hyperlink}{suffix}</w:p>")

    return (
        '<w:sdt><w:sdtPr><w:alias w:val="DAFTAR ISI"/><w:docPartObj>'
        '<w:docPartGallery w:val="Table of Contents"/><w:docPartUnique/>'
        "</w:docPartObj></w:sdtPr><w:sdtContent>"
        + "".join(paragraphs)
        + "</w:sdtContent></w:sdt>"
    )


def add_toc(path: str) -> None:
    with zipfile.ZipFile(path) as source:
        parts = {name: source.read(name) for name in source.namelist()}

    document = parts["word/document.xml"].decode("utf-8")

    paragraphs = list(
        re.finditer(r"<w:p>(?:(?!</w:p>).)*?<w:pStyle w:val=\"TOCPlaceholder\"/>(?:(?!</w:p>).)*?</w:p>", document, re.S)
    )
    if not paragraphs:
        raise SystemExit("Paragraf TOCPlaceholder tidak ditemukan")

    entries: list[tuple[int, str, str]] = []
    for match in paragraphs:
        paragraph = match.group(0)
        value = text_of(paragraph)
        if "\t" not in value:
            raise SystemExit(f"Entri TOC tanpa tab: {value!r}")
        title, page = value.rsplit("\t", 1)
        indent_match = re.search(r'<w:ind w:left="(\d+)"/>', paragraph)
        left = int(indent_match.group(1)) if indent_match else 0
        level = 1 if left == 0 else 2 if left == 280 else 3
        entries.append((level, title.strip(), page.strip()))

    first, last = paragraphs[0], paragraphs[-1]
    if document[first.start() : last.end()].count("<w:p>") != len(paragraphs):
        raise SystemExit("Entri TOCPlaceholder tidak berurutan")
    sdt = build_toc(entries)
    document = document[: first.start()] + sdt + document[last.end() :]

    headings = re.findall(
        r"<w:p>(?:(?!</w:p>).)*?<w:pStyle w:val=\"Heading[123]\"/>(?:(?!</w:p>).)*?</w:p>",
        document,
        re.S,
    )
    if len(headings) != len(entries):
        raise SystemExit(f"Jumlah heading ({len(headings)}) berbeda dari entri TOC ({len(entries)})")
    for index in range(len(entries)):
        anchor = f"_Toc{90000001 + index}"
        if f'w:name="{anchor}"' not in document:
            raise SystemExit(f"Bookmark {anchor} tidak ditemukan pada heading")

    parts["word/document.xml"] = document.encode("utf-8")

    styles = parts["word/styles.xml"].decode("utf-8")
    if 'w:styleId="TOC1"' not in styles:
        styles = styles.replace("</w:styles>", STYLE_XML + "</w:styles>")
        parts["word/styles.xml"] = styles.encode("utf-8")

    settings = parts["word/settings.xml"].decode("utf-8")
    if "<w:updateFields" not in settings:
        settings = settings.replace("<w:compat>", '<w:updateFields w:val="true"/><w:compat>', 1)
        parts["word/settings.xml"] = settings.encode("utf-8")

    temporary = f"{path}.tmp"
    with zipfile.ZipFile(temporary, "w", zipfile.ZIP_DEFLATED) as target:
        for name, data in parts.items():
            target.writestr(name, data)
    os.replace(temporary, path)
    print(f"toc-field: {path} ({len(entries)} entri)")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit("Usage: add-toc-field.py <file.docx> [...]")
    for file_path in sys.argv[1:]:
        add_toc(file_path)
