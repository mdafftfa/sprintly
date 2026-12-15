"""Isi nomor halaman Daftar Isi/Gambar/Tabel dari hasil ekspor PDF.

Dipakai setelah build-docx.cjs menghasilkan docx dan docx dikonversi ke PDF:
    node docs/kp/build-docx.cjs
    soffice --headless --convert-to pdf --outdir docs/kp docs/kp/Buku-KP-3124510006.docx
    python3 docs/kp/fill-pages.py
    node docs/kp/build-docx.cjs
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parent
PDF = BASE / "Buku-KP-3124510006.pdf"
ENTRIES = BASE / "toc-entries.json"
OUT = BASE / "toc-pages.json"

# Judul bab tidak dicari langsung karena kalimat yang sama juga muncul pada
# subbab 1.6 Sistematika Penulisan; halaman bab diambil dari subbab pertamanya.
CHAPTER_CHILD = {
    "BAB I PENDAHULUAN": "1.1 Latar Belakang",
    "BAB II GAMBARAN PERUSAHAAN": "2.1 Profil Perusahaan",
    "BAB III TEORI PENUNJANG DAN RANCANGAN SISTEM": "3.1 Teori Penunjang",
    "BAB IV HASIL DAN PEMBAHASAN": "4.1 Hasil Kerja Praktik",
    "BAB V PENUTUP": "5.1 Kesimpulan",
    "LAMPIRAN": "Lampiran 1 Foto Dokumentasi Kegiatan Kerja Praktik",
}


def normalize(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip().lower()


def main() -> int:
    pdf = Path(sys.argv[1]) if len(sys.argv) > 1 else PDF
    if not pdf.exists():
        print(f"PDF tidak ditemukan: {pdf}", file=sys.stderr)
        return 1

    raw = subprocess.run(
        ["pdftotext", "-layout", str(pdf), "-"],
        check=True,
        capture_output=True,
        text=True,
    ).stdout
    pages = [normalize(page) for page in raw.split("\f")]

    front_pages = [i for i, page in enumerate(pages) if "daftar lampiran" in page]
    if not front_pages:
        print("Halaman DAFTAR LAMPIRAN tidak ditemukan", file=sys.stderr)
        return 1
    body_start = max(front_pages) + 1

    entries = json.loads(ENTRIES.read_text())
    result: dict[str, int] = {}
    missing: list[str] = []

    for entry in entries:
        key = entry["key"]
        needle = normalize(CHAPTER_CHILD.get(key, key))
        for index in range(body_start, len(pages)):
            if needle in pages[index]:
                result[key] = index - body_start + 1
                break
        else:
            missing.append(key)

    OUT.write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n")
    print(f"body_start={body_start + 1}, entri={len(result)}, tidak ditemukan={len(missing)}")
    for key in missing:
        print(f"  - {key}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
