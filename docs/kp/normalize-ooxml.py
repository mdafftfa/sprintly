"""Normalisasi paket OOXML agar dapat diimpor Google Docs/Slides.

OPC mensyaratkan ``[Content_Types].xml`` sebagai bagian pertama paket.
JSZip (docx/pptxgenjs) kadang menaruhnya di tengah dan menyertakan entry
direktori; Google Drive dapat menolak paket seperti itu dan hanya menampilkan
tautan unduhan alih-alih membuka Google Docs/Slides.

Penggunaan:
    python3 docs/kp/normalize-ooxml.py docs/kp/Buku-KP-3124510006.docx
"""

from __future__ import annotations

import os
import sys
import zipfile


def normalize(path: str) -> None:
    with zipfile.ZipFile(path) as source:
        names = [name for name in source.namelist() if not name.endswith("/")]

        if "[Content_Types].xml" not in names:
            raise SystemExit(f"Bukan paket OOXML: {path}")

        order = ["[Content_Types].xml"]
        if "_rels/.rels" in names:
            order.append("_rels/.rels")
        order += [name for name in names if name not in order]

        temporary = f"{path}.tmp"

        with zipfile.ZipFile(temporary, "w", zipfile.ZIP_DEFLATED) as target:
            for name in order:
                info = source.getinfo(name)
                entry = zipfile.ZipInfo(name, date_time=info.date_time)
                entry.compress_type = zipfile.ZIP_DEFLATED
                entry.external_attr = info.external_attr
                target.writestr(entry, source.read(name))

    os.replace(temporary, path)
    print(f"normalized: {path}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit("Usage: normalize-ooxml.py <file.docx|file.pptx> [...]")

    for file_path in sys.argv[1:]:
        normalize(file_path)
