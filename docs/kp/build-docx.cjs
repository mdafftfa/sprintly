/**
 * Build the Kerja Praktik report (.docx) for Muhammad Daffa Teuku Filan Alfarizhi.
 *
 * Format follows "Aturan Format Buku KP" (PENS): A5 paper, Times New Roman 10,
 * single spacing, cover + two endorsement pages + abstract + preface + lists +
 * BAB I-V + Lampiran.
 *
 * Seluruh isi, tabel, dan angka pada laporan ini diselaraskan dengan kode
 * aplikasi Sprintly pada repositori ini (rute, migrasi, service, dan tes).
 *
 * Usage: node docs/kp/build-docx.cjs
 */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Bookmark,
  HeadingLevel,
  AlignmentType,
  ImageRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  ShadingType,
  PageBreak,
  Footer,
  PageNumber,
  NumberFormat,
  BorderStyle,
  LevelFormat,
  VerticalAlign,
  TabStopType,
  LeaderType,
  HorizontalPositionRelativeFrom,
  VerticalPositionRelativeFrom,
  TextWrappingType,
  LineRuleType,
  convertMillimetersToTwip,
} = require("docx");

const FIG_DIR = path.join(__dirname, "figures");
const OUT = path.join(__dirname, "Buku-KP-3124510006.docx");
const PAGES_FILE = path.join(__dirname, "toc-pages.json");
const ENTRIES_FILE = path.join(__dirname, "toc-entries.json");
const PAGES = fs.existsSync(PAGES_FILE) ? JSON.parse(fs.readFileSync(PAGES_FILE, "utf8")) : {};

const PAGE_WIDTH = convertMillimetersToTwip(148); // A5
const PAGE_HEIGHT = convertMillimetersToTwip(210);
const MARGIN = {
  top: convertMillimetersToTwip(20),
  bottom: convertMillimetersToTwip(18),
  left: convertMillimetersToTwip(22),
  right: convertMillimetersToTwip(18),
};
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN.left - MARGIN.right; // 6123 twip
const IMAGE_WIDTH = Math.round((108 / 25.4) * 96); // 108 mm in px at 96 dpi
const FONT = "Times New Roman";
const SIZE = 20; // 10 pt
const INDENT = convertMillimetersToTwip(6);

/* ---------------------------------------------------------------- helpers */

const pngSize = (file) => {
  const buffer = fs.readFileSync(file);
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
};

const body = (text, options = {}) =>
  new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 240, before: 0, after: options.after ?? 0 },
    indent: options.indent === false ? undefined : { firstLine: INDENT },
    children: [
      new TextRun({
        text,
        font: FONT,
        size: options.size ?? SIZE,
        bold: options.bold,
        italics: options.italics,
      }),
    ],
  });

const centered = (text, options = {}) =>
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { line: 240, before: options.before ?? 0, after: options.after ?? 0 },
    keepNext: options.keepNext,
    children: [
      new TextRun({
        text,
        font: FONT,
        size: options.size ?? SIZE,
        bold: options.bold,
        italics: options.italics,
        allCaps: options.allCaps,
      }),
    ],
  });

const plain = (text, options = {}) =>
  new Paragraph({
    alignment: AlignmentType.LEFT,
    spacing: { line: 240, before: options.before ?? 0, after: options.after ?? 0 },
    children: [
      new TextRun({
        text,
        font: FONT,
        size: options.size ?? SIZE,
        bold: options.bold,
        italics: options.italics,
      }),
    ],
  });

const headingRuns = (text) => {
  const run = new TextRun({ text, font: FONT });
  const anchor = TOC_BOOKMARK.get(text);
  return anchor ? [new Bookmark({ id: anchor, children: [run] })] : [run];
};

const bab = (text) =>
  new Paragraph({
    heading: HeadingLevel.HEADING_1,
    pageBreakBefore: true,
    children: headingRuns(text),
  });

const sub = (text) =>
  new Paragraph({
    heading: HeadingLevel.HEADING_2,
    children: headingRuns(text),
  });

const subsub = (text) =>
  new Paragraph({
    heading: HeadingLevel.HEADING_3,
    children: headingRuns(text),
  });

const bullet = (text, level = 0) =>
  new Paragraph({
    numbering: { reference: "poin", level },
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 240 },
    children: [new TextRun({ text, font: FONT, size: SIZE })],
  });

const imageParagraph = (file, drawWidth, options = {}) => {
  const source = path.join(FIG_DIR, file);
  const { width, height } = pngSize(source);
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { line: 240, before: options.before ?? 120, after: options.after ?? 40 },
    children: [
      new ImageRun({
        type: "png",
        data: fs.readFileSync(source),
        transformation: { width: drawWidth, height: Math.round((drawWidth * height) / width) },
      }),
    ],
  });
};

const figure = (file, caption) => {
  const source = path.join(FIG_DIR, file);
  const { width } = pngSize(source);
  return [imageParagraph(file, Math.min(IMAGE_WIDTH, width)), centered(caption, { size: 19, after: 200 })];
};

const tableCaption = (text) => centered(text, { size: 19, before: 160, after: 60, keepNext: true });

const cell = (text, width, options = {}) =>
  new TableCell({
    width: { size: width, type: WidthType.DXA },
    verticalAlign: VerticalAlign.CENTER,
    shading: options.header
      ? { type: ShadingType.CLEAR, color: "auto", fill: "EDE8F4" }
      : undefined,
    margins: { top: 40, bottom: 40, left: 80, right: 80 },
    children: [
      new Paragraph({
        alignment: options.align ?? AlignmentType.LEFT,
        spacing: { line: 220 },
        children: [
          new TextRun({
            text: String(text ?? ""),
            font: FONT,
            size: options.size ?? SIZE,
            bold: options.header || options.bold,
          }),
        ],
      }),
    ],
  });

const table = (headers, rows, widths, options = {}) =>
  new Table({
    columnWidths: widths,
    width: { size: widths.reduce((sum, item) => sum + item, 0), type: WidthType.DXA },
    rows: [
      ...(headers.length
        ? [
            new TableRow({
              tableHeader: true,
              cantSplit: true,
              children: headers.map((text, index) => cell(text, widths[index], { header: true, size: options.size })),
            }),
          ]
        : []),
      ...rows.map(
        (row, rowIndex) =>
          new TableRow({
            cantSplit: true,
            children: row.map((text, index) =>
              cell(text, widths[index], {
                align: options.align?.[index] ?? AlignmentType.LEFT,
                bold: options.boldRows?.includes(rowIndex),
                size: options.size,
              })
            ),
          })
      ),
    ],
  });

/* -------------------------------------------------- daftar isi (manual) */

const tocEntry = (level, text, key) => {
  const page = PAGES[key];
  const indent = [0, 280, 560][level - 1];
  return new Paragraph({
    style: "TOCPlaceholder",
    alignment: AlignmentType.LEFT,
    spacing: { line: 240 },
    indent: { left: indent },
    tabStops: [{ type: TabStopType.RIGHT, position: CONTENT_WIDTH, leader: LeaderType.DOT }],
    children: [
      new TextRun({
        text: `${text}\t${page ?? ""}`,
        font: FONT,
        size: level === 1 ? 20 : 19,
        bold: level === 1,
      }),
    ],
  });
};

const TOC = [
  [1, "BAB I PENDAHULUAN", "BAB I PENDAHULUAN"],
  [2, "1.1 Latar Belakang", "1.1 Latar Belakang"],
  [2, "1.2 Rumusan Masalah", "1.2 Rumusan Masalah"],
  [2, "1.3 Batasan Masalah", "1.3 Batasan Masalah"],
  [2, "1.4 Tujuan", "1.4 Tujuan"],
  [2, "1.5 Metodologi Pengumpulan Data", "1.5 Metodologi Pengumpulan Data"],
  [2, "1.6 Sistematika Penulisan", "1.6 Sistematika Penulisan"],
  [1, "BAB II GAMBARAN PERUSAHAAN", "BAB II GAMBARAN PERUSAHAAN"],
  [2, "2.1 Profil Perusahaan", "2.1 Profil Perusahaan"],
  [2, "2.2 Sejarah Perusahaan", "2.2 Sejarah Perusahaan"],
  [2, "2.3 Visi dan Misi", "2.3 Visi dan Misi"],
  [2, "2.4 Struktur Organisasi", "2.4 Struktur Organisasi"],
  [2, "2.5 Kegiatan Usaha dan Lingkungan Kerja", "2.5 Kegiatan Usaha dan Lingkungan Kerja"],
  [1, "BAB III TEORI PENUNJANG DAN RANCANGAN SISTEM", "BAB III TEORI PENUNJANG DAN RANCANGAN SISTEM"],
  [2, "3.1 Teori Penunjang", "3.1 Teori Penunjang"],
  [3, "3.1.1 Kanban", "3.1.1 Kanban"],
  [3, "3.1.2 Laravel", "3.1.2 Laravel"],
  [3, "3.1.3 React, Inertia, TypeScript, dan Tailwind CSS", "3.1.3 React, Inertia, TypeScript, dan Tailwind CSS"],
  [3, "3.1.4 Gitea, REST API, OAuth 2.0, dan Webhook", "3.1.4 Gitea, REST API, OAuth 2.0, dan Webhook"],
  [3, "3.1.5 JSON Web Token", "3.1.5 JSON Web Token"],
  [3, "3.1.6 PostgreSQL", "3.1.6 PostgreSQL"],
  [3, "3.1.7 Kendali Akses Berbasis Peran", "3.1.7 Kendali Akses Berbasis Peran"],
  [3, "3.1.8 Pengujian Otomatis", "3.1.8 Pengujian Otomatis"],
  [2, "3.2 Rancangan Sistem", "3.2 Rancangan Sistem"],
  [3, "3.2.1 Arsitektur Sistem", "3.2.1 Arsitektur Sistem"],
  [3, "3.2.2 Tumpukan Teknologi", "3.2.2 Tumpukan Teknologi"],
  [3, "3.2.3 Kebutuhan Fungsional", "3.2.3 Kebutuhan Fungsional"],
  [3, "3.2.4 Aktor, Peran, dan Hak Akses", "3.2.4 Aktor, Peran, dan Hak Akses"],
  [3, "3.2.5 Use Case Sistem", "3.2.5 Use Case Sistem"],
  [3, "3.2.6 Alur Sinkronisasi Gitea", "3.2.6 Alur Sinkronisasi Gitea"],
  [3, "3.2.7 Gate Review", "3.2.7 Gate Review"],
  [3, "3.2.8 Rancangan Basis Data", "3.2.8 Rancangan Basis Data"],
  [3, "3.2.9 Rancangan Antarmuka dan Halaman", "3.2.9 Rancangan Antarmuka dan Halaman"],
  [3, "3.2.10 Rancangan API", "3.2.10 Rancangan API"],
  [3, "3.2.11 Kebutuhan Non-Fungsional", "3.2.11 Kebutuhan Non-Fungsional"],
  [3, "3.2.12 Penjadwalan Tugas Otomatis", "3.2.12 Penjadwalan Tugas Otomatis"],
  [1, "BAB IV HASIL DAN PEMBAHASAN", "BAB IV HASIL DAN PEMBAHASAN"],
  [2, "4.1 Hasil Kerja Praktik", "4.1 Hasil Kerja Praktik"],
  [3, "4.1.1 Lingkungan Implementasi", "4.1.1 Lingkungan Implementasi"],
  [3, "4.1.2 Tampilan Board Kanban", "4.1.2 Tampilan Board Kanban"],
  [3, "4.1.3 Tampilan Halaman Detail Card", "4.1.3 Tampilan Halaman Detail Card"],
  [3, "4.1.4 Hasil Pengujian Fungsional", "4.1.4 Hasil Pengujian Fungsional"],
  [3, "4.1.5 Hasil Tes Otomatis", "4.1.5 Hasil Tes Otomatis"],
  [2, "4.2 Analisa dan Pembahasan", "4.2 Analisa dan Pembahasan"],
  [1, "BAB V PENUTUP", "BAB V PENUTUP"],
  [2, "5.1 Kesimpulan", "5.1 Kesimpulan"],
  [2, "5.2 Saran", "5.2 Saran"],
  [1, "LAMPIRAN", "LAMPIRAN"],
  [2, "Lampiran 1 Foto Dokumentasi Kegiatan Kerja Praktik", "Lampiran 1 Foto Dokumentasi Kegiatan Kerja Praktik"],
];

const TOC_BOOKMARK = new Map(TOC.map(([, text], index) => [text, `_Toc${90000001 + index}`]));

const signatureBlock = (left, right) => {
  const split = Math.round(CONTENT_WIDTH * 0.6);
  return new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: [split, CONTENT_WIDTH - split],
    borders: {
      top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    },
    rows: Array.from({ length: Math.max(left.length, right.length) }).map(
      (_, line) =>
        new TableRow({
          children: [
            new TableCell({
              width: { size: split, type: WidthType.DXA },
              margins: { top: 0, bottom: 0, left: 0, right: 100 },
              children: [plain(left[line] ?? "", { size: 18, after: 0 })],
            }),
            new TableCell({
              width: { size: CONTENT_WIDTH - split, type: WidthType.DXA },
              margins: { top: 0, bottom: 0, left: 100, right: 0 },
              children: [plain(right[line] ?? "", { size: 18, after: 0 })],
            }),
          ],
        })
    ),
  });
};

const stampBox = (label) =>
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { line: 240, before: 120, after: 120 },
    border: {
      top: { style: BorderStyle.DASHED, size: 4, color: "888888" },
      bottom: { style: BorderStyle.DASHED, size: 4, color: "888888" },
      left: { style: BorderStyle.DASHED, size: 4, color: "888888" },
      right: { style: BorderStyle.DASHED, size: 4, color: "888888" },
    },
    children: [new TextRun({ text: label, font: FONT, size: 18, color: "666666", italics: true })],
  });

const rule = (spaceAfter = 120) =>
  new Paragraph({
    spacing: { line: 240, after: spaceAfter },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "000000", space: 1 } },
    children: [new TextRun({ text: "", font: FONT, size: 2 })],
  });

const pageBreak = () => new Paragraph({ children: [new PageBreak()] });

/* ------------------------------------------------------------------ content */

const JUDUL =
  "RANCANG BANGUN SISTEM MANAJEMEN PROYEK BERBASIS KANBAN DENGAN INTEGRASI GITEA PADA CV AGSATU KEDIRI";
const JUDUL_BARIS = [
  "RANCANG BANGUN SISTEM MANAJEMEN PROYEK",
  "BERBASIS KANBAN DENGAN INTEGRASI GITEA",
  "PADA CV AGSATU KEDIRI",
];
const NAMA = "MUHAMMAD DAFFA TEUKU FILAN ALFARIZHI";
const NRP = "3124510006";
const DOSEN = "Grezio Arifiyan Primajaya, S.Kom., M.Kom";
const NIP = "199208262022031007";
const PERIODE = "Periode September – Desember 2026";

// Cover mengikuti contoh "Cover Buku KP" pada berkas Aturan Format Buku KP:
// latar oranye (#ED7D31) mulai 47 mm dari atas halaman, logo PENS di pita
// putih atas, lalu teks judul, penulis, dosen pembimbing, dan identitas
// program studi di atas bidang oranye.
const mm = (value) => convertMillimetersToTwip(value);

const coverLine = (text, options = {}) =>
  new Paragraph({
    alignment: options.align ?? AlignmentType.CENTER,
    spacing: {
      before: options.before ?? 0,
      after: options.after ?? 0,
      line: options.line ?? 240,
      lineRule: options.lineRule ?? LineRuleType.AUTO,
    },
    indent: options.right ? { right: mm(options.right) } : undefined,
    children: [
      new TextRun({
        text,
        font: FONT,
        size: options.size ?? SIZE,
        bold: options.bold,
        italics: options.italics,
      }),
    ],
  });

const coverBackground = new Paragraph({
  spacing: { line: 20, lineRule: LineRuleType.EXACT },
  children: [
    new ImageRun({
      type: "png",
      data: fs.readFileSync(path.join(FIG_DIR, "cover-bg.png")),
      transformation: {
        width: Math.round((148 / 25.4) * 96),
        height: Math.round((210 / 25.4) * 96),
      },
      floating: {
        horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: 0 },
        verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: 0 },
        behindDocument: true,
        allowOverlap: true,
        wrap: { type: TextWrappingType.NONE },
      },
    }),
  ],
});

const COVER_TABLE_WIDTH = mm(104);
const COVER_NRP_WIDTH = mm(20);
const coverNames = new Table({
  alignment: AlignmentType.CENTER,
  width: { size: COVER_TABLE_WIDTH, type: WidthType.DXA },
  columnWidths: [COVER_TABLE_WIDTH - COVER_NRP_WIDTH, COVER_NRP_WIDTH],
  borders: {
    top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  },
  rows: [
    new TableRow({
      children: [
        new TableCell({
          width: { size: COVER_TABLE_WIDTH - COVER_NRP_WIDTH, type: WidthType.DXA },
          margins: { top: 0, bottom: 0, left: 0, right: 0 },
          children: [coverLine(NAMA, { align: AlignmentType.LEFT, bold: true })],
        }),
        new TableCell({
          width: { size: COVER_NRP_WIDTH, type: WidthType.DXA },
          margins: { top: 0, bottom: 0, left: 0, right: 0 },
          children: [coverLine(NRP, { align: AlignmentType.RIGHT, bold: true })],
        }),
      ],
    }),
  ],
});

const cover = [
  coverBackground,
  coverLine("KERJA PRAKTIK", { align: AlignmentType.RIGHT, size: 18, bold: true, before: mm(17.5), right: 4 }),
  ...JUDUL_BARIS.map((baris, index) =>
    coverLine(baris, {
      bold: true,
      size: 22,
      before: index === 0 ? mm(34) : 0,
      line: 310,
      lineRule: LineRuleType.EXACT,
    })
  ),
  coverLine("Oleh:", { italics: true, before: mm(21), after: mm(1.5) }),
  coverNames,
  coverLine("Dosen Pembimbing:", { italics: true, before: mm(28), after: mm(1) }),
  coverLine(DOSEN, { bold: true }),
  coverLine(`NIP. ${NIP}`, { bold: true }),
  coverLine("D3 TEKNIK INFORMATIKA (PJJ)", { bold: true, before: mm(26) }),
  coverLine("DEPARTEMEN TEKNIK INFORMATIKA", { bold: true, line: 260, lineRule: LineRuleType.EXACT }),
  coverLine("POLITEKNIK ELEKTRONIKA NEGERI SURABAYA", { bold: true, line: 260, lineRule: LineRuleType.EXACT }),
  coverLine("2026", { bold: true, line: 260, lineRule: LineRuleType.EXACT }),
];

const halamanPengesahanPens = [
  plain("LAPORAN KERJA PRAKTIK", { size: 18, before: 60, after: 40 }),
  rule(160),
  centered("LEMBAR PENGESAHAN", { bold: true, size: 22, after: 60 }),
  centered("LAPORAN KERJA PRAKTIK", { bold: true, after: 60 }),
  ...JUDUL_BARIS.map((baris) => centered(baris, { bold: true, size: 19, after: 0 })),
  centered(PERIODE, { size: 19, after: 180 }),
  centered("Disusun oleh:", { bold: true, size: 19, after: 60 }),
  centered(NAMA, { size: 19, after: 0 }),
  centered(`NRP ${NRP}`, { size: 19, after: 200 }),
  centered("Mengetahui,", { size: 19, after: 120 }),
  signatureBlock(
    ["DOSEN PEMBIMBING", "", "", "", DOSEN, `NIP ${NIP}`],
    ["KOORDINATOR KP", "", "", "", "..........................................", "NIP .........................................."]
  ),
  centered("KEPALA PROGRAM STUDI D3 TEKNIK INFORMATIKA", { size: 19, before: 200, after: 300 }),
  centered("..........................................", { size: 19, after: 0 }),
  centered("NIP ..........................................", { size: 19, after: 200 }),
  stampBox("Ruang stempel Program Studi Teknik Informatika PENS"),
  rule(0),
];

const halamanPengesahanPerusahaan = [
  plain("LAPORAN KERJA PRAKTIK", { size: 18, before: 60, after: 40 }),
  rule(160),
  centered("LEMBAR PENGESAHAN", { bold: true, size: 22, after: 60 }),
  centered("LAPORAN KERJA PRAKTIK", { bold: true, after: 60 }),
  ...JUDUL_BARIS.map((baris) => centered(baris, { bold: true, size: 19, after: 0 })),
  centered(PERIODE, { size: 19, after: 180 }),
  centered("Disusun oleh:", { bold: true, size: 19, after: 60 }),
  centered(NAMA, { size: 19, after: 0 }),
  centered(`NRP ${NRP}`, { size: 19, after: 200 }),
  body(
    `Yang bertanda tangan di bawah ini menerangkan bahwa ${NAMA} (NRP ${NRP}), mahasiswa Program Studi D3 PJJ Teknik Informatika, Politeknik Elektronika Negeri Surabaya, telah melaksanakan Kerja Praktik di CV AGSATU Kediri dengan judul “${JUDUL}”. Yang bersangkutan telah melaksanakan seluruh rangkaian kegiatan Kerja Praktik sesuai dengan ketentuan yang berlaku di perusahaan.`,
    { size: 19, after: 200 }
  ),
  centered("Menyetujui,", { size: 19, after: 120 }),
  centered("PEMBIMBING KERJA PRAKTIK", { size: 19, after: 0 }),
  centered("CV AGSATU KEDIRI", { size: 19, after: 900 }),
  centered("..........................................", { size: 19, after: 0 }),
  centered("Jabatan ..........................................", { size: 19, after: 200 }),
  stampBox("Ruang stempel CV AGSATU"),
  rule(0),
];

const abstrak = [
  centered("ABSTRAK", { bold: true, size: 22, after: 240 }),
  body(
    "CV AGSATU Kediri mengelola pekerjaan proyek perangkat lunak dengan beberapa repositori Gitea, sedangkan pembahasan tugas berjalan pada percakapan tim yang terpisah. Kondisi ini membuat posisi pekerjaan sulit dipantau, penugasan tidak tercatat pada satu tempat, dan laporan progres harus disusun manual. Kerja Praktik ini merancang dan membangun Sprintly, yaitu sistem manajemen proyek berbasis Kanban yang terintegrasi dengan Gitea.",
    { after: 100 }
  ),
  body(
    "Sistem dibangun dengan Laravel 13.46 dan PHP 8.5 pada sisi peladen, React 19 dan TypeScript dengan Inertia 3 pada sisi antarmuka, serta PostgreSQL sebagai basis data produksi. Integrasi Gitea mencakup tiga hal utama: repositori Gitea otomatis menjadi workspace beserta board awal, issue baru otomatis menjadi card pada kolom To Do melalui webhook yang diverifikasi tanda tangan HMAC SHA-256, dan card hanya boleh masuk kolom Done setelah pemeriksaan CI serta persetujuan reviewer atau assignee terpenuhi. Hak akses dibagi menjadi tiga peran global, yaitu Super Admin, Admin, dan Member.",
    { after: 100 }
  ),
  body(
    "Hasil pengujian menunjukkan seluruh fungsi utama berjalan sesuai rancangan. Sinkronisasi repositori bersifat idempoten dan tidak menghapus data ketika API gagal, webhook menolak permintaan tanpa tanda tangan yang sah, dan gate review mengembalikan card ke In Progress ketika pemeriksaan CI gagal atau reviewer meminta perubahan. Sebanyak 185 tes otomatis dengan 1237 assertion dinyatakan lulus, analisis statis tidak menemukan kesalahan, dan pemeriksaan tipe TypeScript bersih. Akun pengguna diverifikasi melalui surel dengan pengiriman SMTP Gmail dan sesi login dapat diingat hingga 30 hari. Pemantauan aplikasi tersedia melalui Laravel Pulse untuk request, slow query, exception, cache, queue, dan metrik server.",
    { after: 160 }
  ),
  plain("Kata kunci: Kanban, Gitea, manajemen proyek, Laravel, webhook.", { italics: true }),
];

const kataPengantar = [
  centered("KATA PENGANTAR", { bold: true, size: 22, after: 240 }),
  body(
    "Puji syukur penulis panjatkan ke hadirat Allah Swt. karena atas rahmat-Nya penulis dapat menyelesaikan Buku Laporan Kerja Praktik dengan judul “Rancang Bangun Sistem Manajemen Proyek Berbasis Kanban dengan Integrasi Gitea pada CV AGSATU Kediri”. Laporan ini disusun sebagai salah satu syarat penyelesaian mata kuliah Kerja Praktik pada Program Studi D3 PJJ Teknik Informatika, Politeknik Elektronika Negeri Surabaya.",
    { after: 100 }
  ),
  body(
    "Kerja Praktik dilaksanakan di CV AGSATU Kediri. Selama pelaksanaan, penulis mempelajari proses kerja tim pengembang, merancang sistem, membangun aplikasi, dan mengujinya. Laporan ini memuat latar belakang, gambaran perusahaan, teori penunjang, rancangan sistem, hasil, pembahasan, serta kesimpulan.",
    { after: 100 }
  ),
  body(
    "Pada kesempatan ini penulis menyampaikan terima kasih kepada Bapak Grezio Arifiyan Primajaya, S.Kom., M.Kom. sebagai dosen pembimbing, pimpinan dan seluruh staf CV AGSATU Kediri, serta semua pihak yang membantu penyelesaian laporan ini. Penulis menyadari laporan ini masih memiliki kekurangan, sehingga kritik dan saran sangat penulis harapkan.",
    { after: 240 }
  ),
  new Paragraph({
    alignment: AlignmentType.RIGHT,
    spacing: { line: 240 },
    children: [new TextRun({ text: "Surabaya, Desember 2026", font: FONT, size: SIZE })],
  }),
  new Paragraph({
    alignment: AlignmentType.RIGHT,
    spacing: { line: 240, before: 480 },
    children: [new TextRun({ text: "Penulis", font: FONT, size: SIZE })],
  }),
];

const daftarIsi = [
  centered("DAFTAR ISI", { bold: true, size: 22, after: 200 }),
  ...TOC.map(([level, text, key]) => tocEntry(level, text, key)),
];

const daftarGambar = [
  centered("DAFTAR GAMBAR", { bold: true, size: 22, after: 200 }),
  table(
    ["No.", "Judul Gambar", "Halaman"],
    [
      ["Gambar 3.1", "Arsitektur Sistem Sprintly", PAGES["Gambar 3.1 Arsitektur Sistem Sprintly"] ?? ""],
      ["Gambar 3.2", "Diagram Konteks DFD Sistem Sprintly", PAGES["Gambar 3.2 Diagram Konteks DFD Sistem Sprintly"] ?? ""],
      ["Gambar 3.3", "Data Flow Diagram Level 1 Sistem Sprintly", PAGES["Gambar 3.3 Data Flow Diagram Level 1 Sistem Sprintly"] ?? ""],
      ["Gambar 3.4", "Use Case Diagram Sistem Sprintly", PAGES["Gambar 3.4 Use Case Diagram Sistem Sprintly"] ?? ""],
      [
        "Gambar 3.5",
        "Alur Sinkronisasi Repositori dan Webhook Gitea",
        PAGES["Gambar 3.5 Alur Sinkronisasi Repositori dan Webhook Gitea"] ?? "",
      ],
      [
        "Gambar 3.6",
        "Alur Gate Review Gitea pada Tahap Review / Testing",
        PAGES["Gambar 3.6 Alur Gate Review Gitea pada Tahap Review / Testing"] ?? "",
      ],
      [
        "Gambar 3.7",
        "Entity Relationship Diagram Bagian 1: Pengguna, Workspace, Board, dan Status",
        PAGES["Gambar 3.7 Entity Relationship Diagram Bagian 1: Pengguna, Workspace, Board, dan Status"] ?? "",
      ],
      [
        "Gambar 3.8",
        "Entity Relationship Diagram Bagian 2: Card, Checklist, dan Aktivitas",
        PAGES["Gambar 3.8 Entity Relationship Diagram Bagian 2: Card, Checklist, dan Aktivitas"] ?? "",
      ],
      [
        "Gambar 3.9",
        "Entity Relationship Diagram Bagian 3: Review dan Integrasi Gitea",
        PAGES["Gambar 3.9 Entity Relationship Diagram Bagian 3: Review dan Integrasi Gitea"] ?? "",
      ],
      ["Gambar 4.1", "Tampilan Board Kanban", PAGES["Gambar 4.1 Tampilan Board Kanban"] ?? ""],
      ["Gambar 4.2", "Tampilan Halaman Detail Card", PAGES["Gambar 4.2 Tampilan Halaman Detail Card"] ?? ""],
    ],
    [1100, 4000, 1023],
    { align: [AlignmentType.LEFT, AlignmentType.LEFT, AlignmentType.CENTER] }
  ),
];

const daftarTabel = [
  centered("DAFTAR TABEL", { bold: true, size: 22, after: 200 }),
  table(
    ["No.", "Judul Tabel", "Halaman"],
    [
      ["Tabel 2.1", "Identitas CV AGSATU", PAGES["Tabel 2.1 Identitas CV AGSATU"] ?? ""],
      ["Tabel 3.1", "Tumpukan Teknologi Sistem Sprintly", PAGES["Tabel 3.1 Tumpukan Teknologi Sistem Sprintly"] ?? ""],
      [
        "Tabel 3.2",
        "Kebutuhan Fungsional Sistem Sprintly",
        PAGES["Tabel 3.2 Kebutuhan Fungsional Sistem Sprintly"] ?? "",
      ],
      ["Tabel 3.3", "Peran Global dan Izin Akses", PAGES["Tabel 3.3 Peran Global dan Izin Akses"] ?? ""],
      ["Tabel 3.4", "Matriks Hak Akses per Aksi", PAGES["Tabel 3.4 Matriks Hak Akses per Aksi"] ?? ""],
      ["Tabel 3.5", "Daftar Use Case Sistem Sprintly", PAGES["Tabel 3.5 Daftar Use Case Sistem Sprintly"] ?? ""],
      ["Tabel 3.6", "Matriks Keputusan Gate Review", PAGES["Tabel 3.6 Matriks Keputusan Gate Review"] ?? ""],
      [
        "Tabel 3.7",
        "Kunci Asing dan Relasi Antar Tabel",
        PAGES["Tabel 3.7 Kunci Asing dan Relasi Antar Tabel"] ?? "",
      ],
      ["Tabel 3.8", "Pemetaan Halaman Aplikasi", PAGES["Tabel 3.8 Pemetaan Halaman Aplikasi"] ?? ""],
      ["Tabel 3.9", "Kelompok Endpoint API", PAGES["Tabel 3.9 Kelompok Endpoint API"] ?? ""],
      ["Tabel 3.10", "Kebutuhan Non-Fungsional", PAGES["Tabel 3.10 Kebutuhan Non-Fungsional"] ?? ""],
      ["Tabel 3.11", "Penjadwalan Tugas Otomatis", PAGES["Tabel 3.11 Penjadwalan Tugas Otomatis"] ?? ""],
      ["Tabel 4.1", "Lingkungan Implementasi", PAGES["Tabel 4.1 Lingkungan Implementasi"] ?? ""],
      ["Tabel 4.2", "Hasil Pengujian Fungsional", PAGES["Tabel 4.2 Hasil Pengujian Fungsional"] ?? ""],
      ["Tabel 4.3", "Rincian Tes Otomatis", PAGES["Tabel 4.3 Rincian Tes Otomatis"] ?? ""],
    ],
    [1100, 4000, 1023],
    { align: [AlignmentType.LEFT, AlignmentType.LEFT, AlignmentType.CENTER] }
  ),
];

const daftarLampiran = [
  centered("DAFTAR LAMPIRAN", { bold: true, size: 22, after: 200 }),
  table(
    ["No.", "Judul Lampiran", "Halaman"],
    [
      [
        "Lampiran 1",
        "Foto Dokumentasi Kegiatan Kerja Praktik",
        PAGES["Lampiran 1 Foto Dokumentasi Kegiatan Kerja Praktik"] ?? "",
      ],
    ],
    [1100, 4000, 1023],
    { align: [AlignmentType.LEFT, AlignmentType.LEFT, AlignmentType.CENTER] }
  ),
];

const babSatu = [
  bab("BAB I PENDAHULUAN"),
  sub("1.1 Latar Belakang"),
  body(
    "CV AGSATU adalah perusahaan pengembangan perangkat lunak di Kediri, Jawa Timur. Pekerjaan proyek dikelola dengan beberapa repositori Gitea, sedangkan pembahasan tugas berjalan di grup percakapan terpisah. Pemisahan ini membuat pimpinan sulit melihat posisi pekerjaan setiap saat, penugasan tidak tercatat pada satu tempat, dan laporan progres harus direkap manual.",
    { after: 100 }
  ),
  body(
    "Gitea menyimpan kode sumber, issue, commit, dan hasil integrasi berkelanjutan dengan baik. Namun Gitea tidak menyediakan papan kerja tim, penugasan berjenjang, pemeriksaan mutu sebelum pekerjaan dinyatakan selesai, dan rekapitulasi waktu kerja. Akibatnya status pekerjaan hanya diketahui dari percakapan, dan penyelesaian tugas bergantung pada kebiasaan masing-masing anggota tim.",
    { after: 100 }
  ),
  body(
    "Berdasarkan kondisi tersebut, diperlukan satu sistem manajemen proyek berbasis Kanban yang terhubung langsung ke Gitea. Sistem ini diberi nama Sprintly. Repositori Gitea otomatis menjadi workspace, issue baru otomatis menjadi card, dan perpindahan card ke kolom Done hanya diizinkan setelah pemeriksaan CI serta persetujuan reviewer terpenuhi. Dengan demikian status pekerjaan, bukti penyelesaian, dan jejak aktivitas tercatat pada satu tempat.",
    { after: 100 }
  ),
  sub("1.2 Rumusan Masalah"),
  body("Berdasarkan latar belakang di atas, rumusan masalah Kerja Praktik ini adalah:", { after: 60 }),
  bullet("Bagaimana merancang sistem manajemen proyek berbasis Kanban yang terintegrasi dengan Gitea pada CV AGSATU?"),
  bullet("Bagaimana menyinkronkan repositori dan issue Gitea menjadi workspace dan card secara otomatis?"),
  bullet("Bagaimana memastikan card hanya dapat masuk kolom Done setelah pemeriksaan CI dan review terpenuhi?"),
  sub("1.3 Batasan Masalah"),
  bullet("Sistem berbentuk aplikasi web internal dan dijalankan pada peramban desktop maupun seluler."),
  bullet("Terdapat tiga peran global pengguna, yaitu Super Admin, Admin, dan Member."),
  bullet("Setiap board memiliki empat status tetap, yaitu To Do, In Progress, Review / Testing, dan Done, dan status tersebut tidak dapat diubah melalui antarmuka."),
  bullet("Integrasi hanya menggunakan REST API, OAuth 2.0, dan webhook Gitea sebagai sumber data repositori, issue, commit, serta status CI."),
  bullet("Sistem hanya terhubung ke satu instans Gitea yang dikonfigurasi melalui variabel lingkungan."),
  bullet("Pengujian dilakukan dengan tes otomatis Pest dan pengujian fungsional pada alur utama."),
  sub("1.4 Tujuan"),
  body("Tujuan umum Kerja Praktik ini adalah membangun sistem manajemen proyek berbasis Kanban yang terintegrasi dengan Gitea di CV AGSATU. Tujuan khususnya adalah:", { after: 60 }),
  bullet("Menghasilkan sinkronisasi otomatis repositori Gitea menjadi workspace beserta board dan empat status awalnya."),
  bullet("Menghasilkan pencatatan otomatis issue Gitea menjadi card pada kolom To Do tanpa duplikasi."),
  bullet("Menghasilkan gate review yang menahan card pada tahap Review / Testing sampai CI dan persetujuan reviewer atau assignee terpenuhi."),
  bullet("Menghasilkan jejak aktivitas dan rekapitulasi pekerjaan yang dapat dipantau oleh Admin dan Super Admin."),
  sub("1.5 Metodologi Pengumpulan Data"),
  bullet("Observasi: mengamati alur kerja tim pengembang, penggunaan Gitea, dan cara pelaporan progres harian."),
  bullet("Wawancara: tanya jawab dengan pembimbing lapangan dan anggota tim mengenai kebutuhan pencatatan pekerjaan."),
  bullet("Studi pustaka: mempelajari dokumentasi Laravel, React, Gitea API, dan konsep Kanban."),
  bullet("Dokumentasi: mengumpulkan contoh issue, commit, dan laporan progres sebagai bahan perancangan."),
  sub("1.6 Sistematika Penulisan"),
  body("Laporan ini disusun dalam lima bab dengan susunan sebagai berikut:", { after: 60 }),
  bullet("BAB I PENDAHULUAN memuat latar belakang, rumusan masalah, batasan masalah, tujuan, metodologi pengumpulan data, dan sistematika penulisan."),
  bullet("BAB II GAMBARAN PERUSAHAAN memuat profil, sejarah, visi dan misi, struktur organisasi, serta kegiatan usaha CV AGSATU."),
  bullet("BAB III TEORI PENUNJANG DAN RANCANGAN SISTEM memuat teori yang digunakan dan rancangan sistem yang dibangun."),
  bullet("BAB IV HASIL DAN PEMBAHASAN memuat hasil implementasi, hasil pengujian, dan analisisnya."),
  bullet("BAB V PENUTUP memuat kesimpulan dan saran."),
];

const babDua = [
  bab("BAB II GAMBARAN PERUSAHAAN"),
  sub("2.1 Profil Perusahaan"),
  body(
    "CV AGSATU adalah perusahaan yang bergerak di bidang pengembangan perangkat lunak dan layanan teknologi informasi. Perusahaan melayani pembuatan aplikasi web, pemeliharaan sistem, dan pendampingan teknis bagi mitra. Seluruh pekerjaan pengembangan dikelola dengan repositori Git yang dihosting pada peladen Gitea milik perusahaan.",
    { after: 100 }
  ),
  tableCaption("Tabel 2.1 Identitas CV AGSATU"),
  table(
    ["Komponen", "Keterangan"],
    [
      ["Nama perusahaan", "CV AGSATU"],
      ["Bidang usaha", "Pengembangan perangkat lunak dan layanan teknologi informasi"],
      ["Lokasi", "Kediri, Jawa Timur"],
      ["Alamat lengkap", ".........................................."],
      ["Tahun berdiri", ".........................................."],
      ["Jumlah karyawan", ".........................................."],
      ["Situs web", ".........................................."],
    ],
    [1900, 4223]
  ),
  body("", { after: 0 }),
  sub("2.2 Sejarah Perusahaan"),
  body(
    "CV AGSATU didirikan sebagai usaha pengembangan perangkat lunak yang melayani kebutuhan mitra di wilayah Kediri dan sekitarnya. Seiring pertambahan proyek, perusahaan mulai menata pekerjaan dengan repositori Git, penugasan tim, dan pemeriksaan mutu sebelum hasil pekerjaan diserahkan kepada mitra.",
    { after: 100 }
  ),
  body("Catatan: bagian ini dilengkapi dengan riwayat resmi perusahaan.", { size: 18, italics: true }),
  sub("2.3 Visi dan Misi"),
  body("Visi CV AGSATU adalah menjadi mitra pengembangan perangkat lunak yang terpercaya bagi usaha di wilayah Jawa Timur. Misi perusahaan adalah:", { after: 60 }),
  bullet("Menyediakan perangkat lunak yang sesuai kebutuhan mitra dan mudah dipelihara."),
  bullet("Menjaga mutu hasil pekerjaan melalui pemeriksaan kode dan pengujian."),
  bullet("Mengembangkan kemampuan tim secara berkelanjutan."),
  body("Catatan: rumusan visi dan misi dilengkapi sesuai dokumen resmi perusahaan.", { size: 18, italics: true }),
  sub("2.4 Struktur Organisasi"),
  body(
    "Struktur organisasi CV AGSATU terdiri atas pimpinan perusahaan, manajer proyek, tim pengembang, tim pemeriksa mutu, dan staf administrasi. Pembagian peran ini menjadi dasar pembagian hak akses pada sistem yang dibangun, yaitu Super Admin untuk pengelolaan akun dan konfigurasi Gitea, Admin untuk pengelolaan pekerjaan, dan Member untuk pelaksanaan tugas.",
    { after: 100 }
  ),
  sub("2.5 Kegiatan Usaha dan Lingkungan Kerja"),
  body(
    "Kegiatan usaha utama adalah pengembangan aplikasi web untuk mitra, meliputi analisis kebutuhan, perancangan, implementasi, pengujian, dan pemeliharaan. Pekerjaan dilakukan secara tim dengan pembagian tugas berdasarkan proyek. Setiap perubahan kode dicatat pada repositori Gitea agar riwayat pekerjaan dapat ditelusuri.",
    { after: 100 }
  ),
];

/* ------------------------------------------------------------------ BAB III */

const tabelTumpukan = [
  ["Bahasa pemrograman", "PHP 8.5.13, TypeScript 5.9", "Sisi peladen dan sisi antarmuka"],
  ["Kerangka kerja", "Laravel 13.46", "Perutean, ORM, validasi, penjadwalan, pengujian"],
  ["Antarmuka", "React 19.3, Inertia 3.11, Tailwind CSS 4.3", "Halaman portal dan komponen antarmuka"],
  ["Komponen UI", "Radix UI, lucide-react", "Komponen aksesibel dan ikon"],
  ["Basis data", "PostgreSQL (produksi), SQLite (pengujian)", "Penyimpanan data relasional"],
  ["Autentikasi", "JWT HS256, Ingat saya 30 hari", "Token akses API dan halaman portal"],
  ["Surel", "SMTP Gmail (TLS 587)", "Verifikasi akun, reset kata sandi, dan pengingat tenggat"],
  ["Integrasi", "Gitea REST API, OAuth 2.0, webhook HMAC SHA-256", "Sinkronisasi repositori, issue, commit, CI, dan wiki"],
  ["Penjadwalan", "Laravel Scheduler", "Pengingat tenggat, prune arsip, dan gate review on-demand"],
  ["Pemantauan", "Laravel Pulse 1.12", "Request, slow query, exception, cache, queue, dan metrik server"],
  ["Pengujian", "Pest 5, PHPStan, Pint", "Tes otomatis, analisis statis, dan format kode"],
  ["Build aset", "Vite 8, Wayfinder", "Bundel aset dan pembangkit rute TypeScript"],
];

const tabelFungsi = [
  ["FR-01", "Autentikasi", "Registrasi, verifikasi surel, login JWT dengan opsi Ingat saya 30 hari, logout, profil, dan pembatasan percobaan login 10 kali per 15 menit.", "P0"],
  ["FR-02", "Autentikasi", "Lupa dan reset kata sandi melalui surel dengan token yang memiliki masa berlaku.", "P0"],
  ["FR-03", "Autentikasi", "Login dan penautan akun melalui OAuth 2.0 Gitea.", "P0"],
  ["FR-04", "Super Admin", "Dashboard ringkasan platform dan daftar pengguna per peran.", "P0"],
  ["FR-05", "Super Admin", "Konfigurasi akun Gitea bersama serta daftar organisasi yang dipantau.", "P0"],
  ["FR-06", "Workspace", "Sinkronisasi repositori menjadi workspace beserta board “Sprint 1 - nama repo” dan empat status.", "P0"],
  ["FR-07", "Workspace", "Daftar workspace dengan avatar repositori, jumlah board, jumlah arsip, dan tautan repositori.", "P0"],
  ["FR-08", "Board", "Board Kanban empat status tetap dengan progres per kolom; perpindahan status melalui halaman card.", "P0"],
  ["FR-09", "Board", "Filter board berdasarkan pencarian, prioritas, label, pengerja, dan tenggat.", "P1"],
  ["FR-10", "Card", "CRUD card, prioritas, tenggat, dan perpindahan status.", "P0"],
  ["FR-11", "Card", "Pencatatan pembuat, sumber card (manual atau Gitea), dan peran pembuat.", "P0"],
  ["FR-12", "Card", "Label, pengerja, checklist, komentar, dan catatan aktivitas.", "P0"],
  ["FR-13", "Card", "Halaman detail card pada satu alamat /card/{id}.", "P0"],
  ["FR-14", "Gitea", "Impor otomatis issue baru menjadi card To Do beserta tautan issue tanpa duplikasi.", "P0"],
  ["FR-15", "Gitea", "Taut dan putus card dengan issue, sinkronisasi status, riwayat commit, dan push wiki.", "P1"],
  ["FR-16", "Arsip", "Arsip dan pemulihan board maupun card; penghapusan permanen hanya untuk owner atau admin.", "P0"],
  ["FR-17", "Wiki", "Pohon dokumen, editor Markdown, pencarian, soft delete, pemulihan, dan sinkronisasi ke Gitea Wiki.", "P1"],
  ["FR-18", "Waktu", "Timer per card, entri manual, ringkasan board, dan laporan waktu.", "P1"],
  ["FR-19", "Notifikasi", "Notifikasi dalam aplikasi, penanda dibaca, badge sidebar, dan notifikasi peramban.", "P0"],
  ["FR-20", "Pengaturan", "Profil, foto, koneksi Gitea, dan informasi peran pengguna.", "P0"],
  ["FR-21", "Status", "Empat status board bersifat tetap dan tidak dapat ditambah, diubah, atau dihapus.", "P0"],
  ["FR-22", "Akses", "Workspace terbuka bagi seluruh pengguna terautentikasi dengan pembatasan aksi merusak.", "P0"],
  ["FR-23", "Pengguna", "Super Admin membuat akun, mengirim ulang verifikasi, mengubah peran, mengaktifkan atau menonaktifkan akun, dan menjaga minimal satu Super Admin aktif.", "P0"],
  ["FR-24", "Audit", "Halaman audit trail dengan filter workspace, aksi, dan rentang tanggal; Member ditolak.", "P1"],
  ["FR-25", "Arsip", "Retensi arsip 90 hari melalui perintah app:prune-archives yang berjalan harian.", "P1"],
  ["FR-26", "Review", "Gate review Gitea dan persetujuan assignee sebelum card masuk Done.", "P0"],
  ["FR-27", "Surel", "Pengiriman surel melalui SMTP Gmail untuk verifikasi akun, reset kata sandi, pengingat tenggat, serta status dan uji koneksi dari halaman pengaturan Super Admin.", "P0"],
];

const tabelPeran = [
  ["super_admin", "Super Admin", "Seluruh izin (*)", "/superadmin/*"],
  ["admin", "Admin", "workspaces.manage, boards.manage, cards.manage, docs.manage, reports.view, gitea.manage", "/admin/*"],
  ["member", "Member", "cards.manage, docs.manage, reports.view", "/member/*"],
];

const tabelMatriks = [
  ["Melihat workspace, board, dan card", "Ya", "Ya", "Ya"],
  ["Membuat board", "Ya", "Ya", "Ya"],
  ["Mengubah, mengarsipkan, dan menghapus board", "Ya", "Ya", "Tidak"],
  ["CRUD card, pindah status, checklist, komentar", "Ya", "Ya", "Ya"],
  ["Menghapus komentar", "Ya", "Ya", "Hanya milik sendiri"],
  ["Mengelola label board", "Ya", "Ya", "Tidak"],
  ["Menghubungkan dan memutus repositori Gitea", "Ya", "Ya", "Tidak"],
  ["Memulihkan board dan card dari arsip", "Ya", "Ya", "Card saja"],
  ["Menghapus permanen card", "Ya", "Ya", "Tidak"],
  ["Memberi persetujuan assignee", "Bila assignee", "Bila assignee", "Bila assignee"],
  ["Mengelola wiki dan dokumen", "Ya", "Ya", "Ya"],
  ["Mencatat waktu kerja", "Ya", "Ya", "Ya"],
  ["Sinkronisasi Gitea global", "Ya", "Ya", "Tidak"],
  ["Mengelola pengguna dan peran global", "Super Admin", "Tidak", "Tidak"],
  ["Melihat audit trail", "Ya", "Ya", "Tidak"],
  ["Memaksa card ke Done (override)", "Ya", "Ya", "Tidak"],
];

const tabelUseCase = [
  ["UC-01", "Pengguna", "Mendaftar dan masuk ke aplikasi", "Token JWT diterbitkan dan profil dimuat"],
  ["UC-02", "Pengguna", "Menautkan akun Gitea", "Token OAuth tersimpan dan status terhubung"],
  ["UC-03", "Super Admin", "Mengelola akun pengguna", "Akun dibuat, peran diubah, atau dinonaktifkan"],
  ["UC-04", "Super Admin", "Mengatur akun dan organisasi Gitea", "Organisasi tersimpan pada pengaturan global"],
  ["UC-05", "Super Admin", "Menyinkronkan repositori", "Workspace dan board awal terbentuk"],
  ["UC-06", "Admin", "Membuat dan mengelola board", "Board baru memiliki empat status tetap"],
  ["UC-07", "Member", "Melihat daftar tugas pribadi", "Statistik tugas yang dibuat atau ditugaskan"],
  ["UC-08", "Pengguna", "Membuat dan mengubah card", "Card tersimpan beserta pembuat dan sumbernya"],
  ["UC-09", "Pengguna", "Memindahkan status card", "Status berubah dan aktivitas tercatat"],
  ["UC-10", "Pengguna", "Memberi komentar dan checklist", "Diskusi dan butir pekerjaan tersimpan"],
  ["UC-11", "Pengguna", "Menautkan checklist ke commit Gitea", "Butir checklist selesai otomatis"],
  ["UC-12", "Pengguna", "Memberi persetujuan assignee", "Vote tersimpan dan gate dihitung ulang"],
  ["UC-13", "Owner atau Admin", "Memaksa card ke Done", "Card masuk Done dengan alasan tercatat"],
  ["UC-14", "Pengguna", "Menulis dokumentasi wiki", "Dokumen tersimpan dan dapat dikirim ke Gitea"],
  ["UC-15", "Admin", "Meninjau audit trail", "Aktivitas terfilter tampil terpaginasikan"],
  ["UC-16", "Pengguna", "Memulihkan data dari arsip", "Board atau card kembali aktif"],
];

const tabelGate = [
  ["Seluruh check success atau warning dan seluruh reviewer terakhir APPROVED", "Lulus", "passed", "Card otomatis masuk Done"],
  ["Ada check failure atau error, atau reviewer meminta perubahan", "Gagal", "failed", "Card kembali ke In Progress dan notifikasi dikirim"],
  ["Check masih pending atau belum ada persetujuan reviewer", "Menunggu", "pending", "Card tetap di Review / Testing"],
  ["Tidak ada data Gitea sama sekali (tanpa PR, CI, dan review)", "Adaptif", "missing", "Done manual diizinkan dan dicatat sebagai bypass"],
  ["Ada assignee yang tidak setuju", "Gagal", "rejected", "Card kembali ke In Progress dan notifikasi dikirim"],
  ["Seluruh assignee setuju dan tidak ada kegagalan CI", "Lulus", "approved", "Card boleh masuk Done"],
  ["Owner atau Admin memaksa Done dengan alasan minimal 5 karakter", "Override", "override", "Card masuk Done dan alasan dicatat pada audit"],
];

const tabelRelasi = [
  ["roles → users", "users.role_id", "Satu peran menaungi banyak pengguna (nullOnDelete)"],
  ["users → workspaces", "workspaces.owner_id", "Satu pengguna memiliki banyak workspace (cascade)"],
  ["workspaces → workspace_members", "workspace_members.workspace_id", "Satu workspace memiliki banyak anggota (cascade)"],
  ["users → workspace_members", "workspace_members.user_id", "Satu pengguna dapat menjadi anggota banyak workspace"],
  ["workspaces → boards", "boards.workspace_id", "Satu workspace memiliki banyak board (cascade)"],
  ["boards → statuses", "statuses.board_id", "Satu board memiliki empat status (cascade)"],
  ["statuses → cards", "cards.status_id", "Satu status menampung banyak card (cascade)"],
  ["users → cards", "cards.created_by_id", "Pembuat card (nullOnDelete)"],
  ["cards → card_labels", "card_labels.card_id", "Relasi banyak ke banyak dengan labels"],
  ["cards → card_assignees", "card_assignees.card_id", "Relasi banyak ke banyak dengan users"],
  ["cards → comments", "comments.card_id", "Satu card memiliki banyak komentar (cascade)"],
  ["cards → checklist_items", "checklist_items.card_id", "Satu card memiliki banyak butir checklist"],
  ["checklist_items → checklist_item_refs", "checklist_item_refs.checklist_item_id", "Satu butir dapat tertaut beberapa commit"],
  ["cards → card_review_states", "card_review_states.card_id", "Satu card memiliki satu ringkasan gate review"],
  ["cards → card_review_votes", "card_review_votes.card_id", "Satu card memiliki banyak vote assignee"],
  ["cards → gitea_links", "gitea_links.card_id", "Satu card dapat tertaut ke issue Gitea"],
  ["workspaces → docs", "docs.workspace_id", "Satu workspace memiliki banyak dokumen wiki"],
  ["docs → docs", "docs.parent_id", "Struktur pohon dokumen (nullOnDelete)"],
  ["users → notifications", "notifications.user_id", "Satu pengguna memiliki banyak notifikasi"],
  ["cards → activity_log", "activity_log.card_id", "Jejak aktivitas per card (nullOnDelete)"],
  ["cards → time_entries", "time_entries.card_id", "Catatan waktu per card (cascade)"],
];

const tabelHalaman = [
  ["Dashboard Super Admin", "/superadmin/dashboard", "dashboard.tsx", "Super Admin"],
  ["Manajemen pengguna", "/superadmin/users", "super-admin-users.tsx", "Super Admin"],
  ["Workspace Super Admin", "/superadmin/workspace", "dashboard.tsx", "Super Admin"],
  ["Dashboard Admin", "/admin/dashboard", "dashboard.tsx", "Admin"],
  ["Workspace Admin", "/admin/workspace", "dashboard.tsx", "Admin"],
  ["Dashboard Member", "/member/dashboard", "dashboard.tsx", "Member"],
  ["Workspace Member", "/member/workspace", "dashboard.tsx", "Member"],
  ["Board Kanban", "/board/{boardId}", "board.tsx", "Semua pengguna"],
  ["Detail card", "/card/{cardId}", "card.tsx", "Semua pengguna"],
  ["Wiki dan dokumen", "/wiki/{workspaceId}", "wiki.tsx", "Semua pengguna"],
  ["Arsip workspace", "/workspace/{id}/archive", "workspace-archive.tsx", "Semua pengguna"],
  ["Notifikasi", "/notifications", "notifications.tsx", "Semua pengguna"],
  ["Audit trail", "/audit-log", "audit-log.tsx", "Admin dan Super Admin"],
  ["Pengaturan akun", "/settings", "settings.tsx", "Semua pengguna"],
];

const tabelApi = [
  ["Health", "GET /api/health", "Pemeriksaan status layanan (publik)"],
  ["Autentikasi", "POST /api/auth/register, /login, /forgot-password, /reset-password, /verify-email", "Registrasi, login, verifikasi surel, dan reset kata sandi"],
  ["Autentikasi", "GET /api/auth/me, PATCH /api/auth/gitea, DELETE /api/auth/gitea", "Profil dan koneksi Gitea"],
  ["OAuth", "GET /api/auth/gitea/authorize, POST /api/auth/gitea/link/authorize, /callback", "Alur OAuth 2.0 Gitea"],
  ["Dashboard", "GET /api/dashboard/super-admin, /admin, /member", "Ringkasan sesuai peran"],
  ["Pengguna", "GET/POST /api/super-admin/users, PATCH /api/super-admin/users/{id}, POST /api/super-admin/users/{id}/resend-verification", "Manajemen akun dan kirim ulang verifikasi oleh Super Admin"],
  ["Surel", "GET /api/super-admin/mail/status, POST /api/super-admin/mail/test", "Status dan uji pengiriman surel SMTP"],
  ["Workspace", "GET /api/workspaces, GET /api/workspaces/{id}, POST /api/workspaces/sync-gitea", "Daftar, detail, dan sinkronisasi workspace"],
  ["Workspace", "GET /api/workspaces/{id}/members, /impact, /archive", "Data pendukung workspace"],
  ["Board", "GET/POST /api/boards, GET/PATCH/DELETE /api/boards/{id}, POST /api/boards/{id}/restore", "Pengelolaan board"],
  ["Card", "POST /api/cards, GET/PATCH/DELETE /api/cards/{id}, POST /api/cards/{id}/restore", "Pengelolaan card"],
  ["Card", "POST/DELETE /api/cards/{id}/labels, /assignees, GET /api/cards/{id}/activity", "Relasi card"],
  ["Checklist", "POST /api/cards/{id}/checklist, PATCH/DELETE /api/cards/{id}/checklist/{itemId}", "Butir checklist card"],
  ["Checklist", "POST /api/cards/{id}/checklist/{itemId}/refs, DELETE .../refs/{refId}", "Tautan checklist ke commit Gitea"],
  ["Review", "GET /api/cards/{id}/review-state, POST /api/cards/{id}/review-state/sync, /override", "Gate review Gitea"],
  ["Persetujuan", "GET /api/cards/{id}/approvals, POST /api/cards/{id}/approvals", "Vote assignee"],
  ["Label", "GET/POST /api/labels, PATCH/DELETE /api/labels/{id}", "Label tingkat board"],
  ["Komentar", "GET/POST /api/comments/card/{cardId}, DELETE /api/comments/{id}", "Diskusi card"],
  ["Waktu", "GET /api/time-tracking/running, POST /stop, /report, /cards/{id}/start, /manual", "Time tracking"],
  ["Dokumen", "GET/POST /api/workspaces/{id}/docs, GET/PATCH/DELETE /api/docs/{id}, /restore, /push-to-gitea", "Wiki dan sinkronisasi Gitea"],
  ["Gitea", "POST /api/gitea/webhook", "Webhook publik dengan verifikasi HMAC"],
  ["Gitea", "GET /api/gitea/repos, /repos/{owner}/{repo}/issues, /boards/{id}/commits, /branches, /push-events", "Data repositori Gitea"],
  ["Gitea", "POST /api/gitea/cards/{id}/link, /sync, DELETE /api/gitea/cards/{id}/link/{linkId}", "Tautan card ke issue"],
  ["Audit", "GET /api/audit-log", "Audit trail dengan filter dan paginasi"],
];

const tabelNfr = [
  ["Kinerja", "Respons API umum di bawah 500 ms pada data uji; pemuatan board terpaginasikan", "Diuji pada lingkungan pengembangan"],
  ["Keamanan", "JWT HS256, Ingat saya 30 hari, verifikasi surel, kata sandi ter-hash, verifikasi HMAC webhook, dan pembatasan laju permintaan", "Teruji pada AuthenticationTest"],
  ["Ketersediaan", "Aplikasi tetap dapat dipakai ketika Gitea tidak tersedia; sinkronisasi gagal tidak menghapus data", "Teruji pada WorkspaceSyncTest"],
  ["Keterpeliharaan", "Controller tipis, logika pada service, keluaran melalui resource, dan analisis statis tanpa temuan", "PHPStan dan Pint"],
  ["Kemudahan pakai", "Empat status tetap, tombol aksi berbahasa Indonesia, dan pesan kesalahan yang jelas", "Diuji secara fungsional"],
  ["Kompatibilitas", "Peramban modern desktop dan seluler; tata letak responsif", "Diuji pada peramban desktop"],
  ["Keterpantauan", "Laravel Pulse memantau request, slow query, exception, cache, queue, dan metrik server melalui dashboard /pulse", "Teruji pada PulseAccessTest"],
  ["Retensi data", "Arsip disimpan 90 hari sebelum dihapus permanen secara otomatis", "Teruji pada PruneArchivesTest"],
];

const tabelJadwal = [
  ["app:sync-review-states", "Manual / on-demand", "Menarik status CI dan review pull request; otomatis dipanggil saat detail card Review / Testing dibuka (cooldown 60 detik)"],
  ["app:send-due-reminders", "Harian pukul 01.00", "Mengirim pengingat untuk card yang mendekati atau melewati tenggat"],
  ["app:prune-archives", "Hari terakhir bulan pukul 02.00", "Menghapus permanen arsip yang melewati masa retensi 90 hari"],
  ["app:remove-cards-without-creator", "Manual", "Membersihkan card tanpa pembuat dengan opsi arsip atau hapus permanen"],
  ["app:create-superadmin", "Manual", "Membuat akun Super Admin pertama beserta role bawaan di produksi"],
];

const babTiga = [
  bab("BAB III TEORI PENUNJANG DAN RANCANGAN SISTEM"),
  body(
    "Bab ini memaparkan teori yang mendasari pembangunan sistem dan rancangan sistem yang dihasilkan. Teori penunjang menjelaskan konsep Kanban, kerangka kerja Laravel, React dan Inertia, Gitea beserta webhook, JSON Web Token, PostgreSQL, kendali akses berbasis peran, dan pengujian otomatis. Rancangan sistem menjelaskan arsitektur, kebutuhan fungsional, aktor dan hak akses, use case, alur integrasi, rancangan basis data, rancangan antarmuka, kontrak API, kebutuhan non-fungsional, dan penjadwalan tugas.",
    { after: 100 }
  ),
  sub("3.1 Teori Penunjang"),
  subsub("3.1.1 Kanban"),
  body(
    "Kanban adalah metode pengelolaan pekerjaan yang menampilkan setiap tugas sebagai kartu pada papan dengan beberapa kolom status. Setiap kartu berpindah kolom mengikuti tahap penyelesaiannya sehingga jumlah pekerjaan pada tiap tahap terlihat langsung. Metode ini menekankan visualisasi alur kerja, pembatasan pekerjaan yang sedang berjalan, dan perbaikan berkelanjutan.",
    { after: 100 }
  ),
  body(
    "Sistem ini memakai empat kolom tetap, yaitu To Do, In Progress, Review / Testing, dan Done. Keempat kolom tersebut ditetapkan pada berkas BoardService dan dibuat otomatis setiap kali board baru terbentuk. Setiap kartu memuat judul, deskripsi, prioritas, tenggat, label, pengerja, checklist, komentar, serta penanda pembuat dan sumber kartu. Perpindahan status dilakukan melalui halaman detail card, bukan dengan menyeret kartu, agar setiap perubahan tercatat pada audit beserta pelakunya dan dapat diperiksa oleh gate review.",
    { after: 100 }
  ),
  subsub("3.1.2 Laravel"),
  body(
    "Laravel adalah kerangka kerja PHP yang menyediakan perutean, migrasi basis data, Object Relational Mapping Eloquent, validasi permintaan, antrean pekerjaan, penjadwalan tugas, dan pengujian terpadu. Aplikasi ini memakai pola controller tipis, service untuk logika bisnis, model untuk data, dan resource untuk bentuk keluaran API. Pola tersebut memisahkan penanganan permintaan HTTP dari aturan bisnis sehingga aturan sinkronisasi, gate review, dan hak akses dapat diuji secara terpisah.",
    { after: 100 }
  ),
  body(
    "Penjadwalan Laravel dipakai untuk pengingat tenggat harian pukul 01.00 dan pembersihan arsip pada hari terakhir setiap bulan pukul 02.00. Pemeriksaan gate review Gitea tidak dipolling periodik, melainkan dijalankan saat detail card Review / Testing dibuka dengan cooldown 60 detik. Middleware dipakai untuk memverifikasi token, membatasi percobaan permintaan, dan memastikan hanya Super Admin yang dapat mengelola akun pengguna. Seluruh operasi tulis yang menyentuh beberapa tabel dibungkus transaksi basis data agar data tetap konsisten ketika terjadi kegagalan.",
    { after: 100 }
  ),
  subsub("3.1.3 React, Inertia, TypeScript, dan Tailwind CSS"),
  body(
    "React adalah pustaka JavaScript untuk membangun antarmuka berbasis komponen. Setiap halaman portal disusun dari komponen yang menerima properti dan mengelola keadaan lokal. Inertia menghubungkan React dengan Laravel tanpa API terpisah pada sisi halaman: server mengirim nama komponen beserta propertinya, lalu Inertia merender komponen tersebut di peramban. Pendekatan ini mempertahankan perutean dan kendali akses di sisi server tanpa kehilangan pengalaman aplikasi satu halaman.",
    { after: 100 }
  ),
  body(
    "TypeScript menjaga tipe data pada antarmuka sehingga ketidaksesuaian bentuk data antara server dan klien terdeteksi saat pemeriksaan tipe. Tailwind CSS dipakai untuk penataan tampilan dengan kelas utilitas, sedangkan Radix UI menyediakan komponen dasar yang aksesibel seperti dialog, tab, dan menu. Vite dipakai untuk membundel aset, dan Wayfinder membangkitkan fungsi TypeScript untuk setiap rute Laravel agar alamat endpoint tidak ditulis manual.",
    { after: 100 }
  ),
  subsub("3.1.4 Gitea, REST API, OAuth 2.0, dan Webhook"),
  body(
    "Gitea adalah layanan pengelolaan repositori Git yang dapat dijalankan sendiri dan menyediakan REST API untuk membaca repositori, issue, commit, cabang, pull request, status integrasi berkelanjutan, dan halaman wiki. Aplikasi ini memakai endpoint repositori untuk sinkronisasi workspace, endpoint issue untuk impor card, endpoint commit dan status untuk gate review, serta endpoint wiki untuk mengirim dokumentasi.",
    { after: 100 }
  ),
  body(
    "OAuth 2.0 dipakai agar pengguna dapat menautkan akun Gitea tanpa menyerahkan kata sandi kepada aplikasi. Aplikasi mengarahkan pengguna ke halaman otorisasi Gitea, menerima kode otorisasi pada alamat callback, lalu menukarnya menjadi token akses yang disimpan dalam bentuk terenkripsi. Token tersebut dipakai untuk membaca repositori yang boleh diakses pengguna dan dapat diputuskan kapan saja dari halaman pengaturan.",
    { after: 100 }
  ),
  body(
    "Webhook adalah mekanisme pemberitahuan kejadian dari Gitea ke aplikasi lain melalui permintaan HTTP. Ketika sebuah issue dibuka atau sebuah commit dikirim, Gitea mengirim permintaan POST ke alamat webhook aplikasi. Setiap permintaan diverifikasi dengan tanda tangan HMAC SHA-256 yang dihitung dari badan permintaan mentah dan rahasia webhook, lalu dibandingkan menggunakan perbandingan waktu tetap. Permintaan tanpa tanda tangan yang sah ditolak dengan kode 401 sehingga pemanggilan palsu tidak dapat membuat data.",
    { after: 100 }
  ),
  subsub("3.1.5 JSON Web Token"),
  body(
    "JSON Web Token adalah token bertanda tangan yang membawa identitas pengguna. Token terdiri atas tiga bagian, yaitu header, payload, dan signature. Aplikasi menerbitkan token HS256 saat login dengan klaim subjek, surel, waktu terbit, dan waktu kedaluwarsa, lalu memeriksa tanda tangan serta masa berlaku token pada setiap permintaan API melalui middleware AuthenticateJwt. Middleware juga memeriksa status akun sehingga akun yang dinonaktifkan langsung kehilangan akses meskipun tokennya belum kedaluwarsa.",
    { after: 100 }
  ),
  subsub("3.1.6 PostgreSQL"),
  body(
    "PostgreSQL adalah sistem basis data relasional yang dipakai pada lingkungan produksi. Seluruh data workspace, board, card, checklist, review, dokumentasi, notifikasi, dan aktivitas disimpan pada tabel relasional dengan kunci asing untuk menjaga konsistensi. Indeks ditambahkan pada kolom yang sering difilter, seperti status card, pengguna pada notifikasi, dan rentang waktu pada catatan waktu. Lingkungan pengujian memakai SQLite dalam memori agar setiap tes berjalan cepat dan terisolasi.",
    { after: 100 }
  ),
  subsub("3.1.7 Kendali Akses Berbasis Peran"),
  body(
    "Kendali akses berbasis peran membatasi tindakan pengguna berdasarkan peran yang dimilikinya. Aplikasi ini memisahkan peran global dan peran workspace. Peran global menentukan jenis portal dan izin umum, sedangkan peran workspace menentukan hak di dalam satu workspace. Penyelesaian peran dilakukan secara deterministik: pemilik workspace berperan owner, akun dengan izin pengelolaan workspace berperan admin, anggota tercatat memakai perannya, dan pengguna lain diperlakukan sebagai member pada workspace terbuka.",
    { after: 100 }
  ),
  subsub("3.1.8 Pengujian Otomatis"),
  body(
    "Pengujian otomatis adalah cara memastikan perilaku aplikasi tetap sesuai rancangan ketika kode berubah. Aplikasi ini memakai Pest di atas PHPUnit untuk tes fitur dan API. Setiap tes menyiapkan basis data SQLite dalam memori, membuat data melalui factory, memanggil endpoint melalui helper HTTP, lalu memeriksa status respons dan keadaan basis data. Analisis statis dengan PHPStan dan Larastan dipakai untuk menemukan kesalahan tipe, sedangkan Pint menjaga format kode tetap seragam.",
    { after: 100 }
  ),
  sub("3.2 Rancangan Sistem"),
  subsub("3.2.1 Arsitektur Sistem"),
  body(
    "Sistem terdiri atas tiga bagian, yaitu antarmuka pengguna berbasis peramban, aplikasi Sprintly berbasis Laravel, dan layanan pendukung berupa PostgreSQL serta server Gitea. Peramban berkomunikasi dengan aplikasi melalui HTTPS dalam bentuk JSON. Aplikasi berkomunikasi dengan PostgreSQL untuk penyimpanan data, dan dengan Gitea untuk membaca repositori, commit, serta status CI. Gitea mengirim webhook ke aplikasi ketika ada issue baru atau push. Arsitektur tersebut ditunjukkan pada Gambar 3.1.",
    { after: 60 }
  ),
  ...figure("02-arsitektur.png", "Gambar 3.1 Arsitektur Sistem Sprintly"),
  body(
    "Untuk memperjelas aliran data, rancangan sistem juga digambarkan menggunakan Data Flow Diagram (DFD). Diagram konteks pada Gambar 3.2 menunjukkan komponen luar yang berinteraksi dengan Sistem Sprintly, yaitu pengguna (Super Admin, Admin, dan Member), Server Gitea, dan layanan SMTP Gmail. Pengguna mengirim data akun, card, komentar, checklist, dan persetujuan, lalu menerima dashboard, board, laporan, notifikasi, serta status gate. Server Gitea bertukar data repositori, issue, commit, status CI, dan wiki melalui REST API, OAuth 2.0, serta webhook, sedangkan SMTP Gmail menerima surel notifikasi dan pemulihan akun.",
    { after: 60 }
  ),
  ...figure("08-dfd-konteks.png", "Gambar 3.2 Diagram Konteks DFD Sistem Sprintly"),
  body(
    "Data Flow Diagram Level 1 pada Gambar 3.3 memecah Sistem Sprintly menjadi empat proses utama, yaitu autentikasi dan manajemen pengguna, pengelolaan workspace, board, dan card, integrasi Gitea dan gate review, serta dokumentasi, laporan, dan notifikasi. Aliran data tersebut disimpan pada enam data store, yaitu pengguna dan peran (D1), workspace dan board (D2), card dan checklist (D3), review dan integrasi Gitea (D4), dokumentasi (D5), serta aktivitas dan notifikasi (D6). Pemisahan ini menunjukkan bahwa seluruh data yang ditampilkan pada antarmuka berasal dari layanan aplikasi dan basis data PostgreSQL, sedangkan data Gitea tetap tersinkron melalui API dan webhook.",
    { after: 60 }
  ),
  ...figure("09-dfd-level-1.png", "Gambar 3.3 Data Flow Diagram Level 1 Sistem Sprintly"),
  subsub("3.2.2 Tumpukan Teknologi"),
  body("Tumpukan teknologi yang dipakai pada sistem dirangkum pada Tabel 3.1.", { after: 0 }),
  tableCaption("Tabel 3.1 Tumpukan Teknologi Sistem Sprintly"),
  table(["Lapisan", "Teknologi", "Peran"], tabelTumpukan, [1500, 2200, 2423]),
  body("", { after: 0 }),
  subsub("3.2.3 Kebutuhan Fungsional"),
  body(
    "Kebutuhan fungsional sistem terdiri atas dua puluh tujuh butir yang dikelompokkan menurut modul. Setiap butir telah diimplementasikan pada kode aplikasi dan diuji melalui tes otomatis. Rincian kebutuhan fungsional disajikan pada Tabel 3.2.",
    { after: 0 }
  ),
  tableCaption("Tabel 3.2 Kebutuhan Fungsional Sistem Sprintly"),
  table(["Kode", "Modul", "Kebutuhan", "Prioritas"], tabelFungsi, [800, 1150, 3150, 1023], {
    align: [AlignmentType.CENTER, AlignmentType.LEFT, AlignmentType.LEFT, AlignmentType.CENTER],
  }),
  body("", { after: 0 }),
  subsub("3.2.4 Aktor, Peran, dan Hak Akses"),
  body(
    "Sistem memiliki tiga peran global dan tiga peran di dalam workspace. Peran global menentukan portal yang dipakai, sedangkan peran workspace menentukan tindakan yang boleh dilakukan pada satu workspace. Setiap peran global membawa daftar izin yang disimpan pada tabel roles. Rincian peran global disajikan pada Tabel 3.3 dan matriks hak akses per aksi pada Tabel 3.4.",
    { after: 0 }
  ),
  tableCaption("Tabel 3.3 Peran Global dan Izin Akses"),
  table(["Peran", "Label", "Izin", "Portal"], tabelPeran, [1350, 1150, 2223, 1400], {
    size: 18,
    align: [AlignmentType.LEFT, AlignmentType.LEFT, AlignmentType.LEFT, AlignmentType.LEFT],
  }),
  body("", { after: 0 }),
  tableCaption("Tabel 3.4 Matriks Hak Akses per Aksi"),
  table(["Aksi", "Owner", "Admin", "Member"], tabelMatriks, [2500, 1240, 1240, 1143], {
    align: [AlignmentType.LEFT, AlignmentType.CENTER, AlignmentType.CENTER, AlignmentType.CENTER],
  }),
  body("", { after: 0 }),
  body(
    "Workspace bersifat terbuka bagi seluruh pengguna terautentikasi. Pengguna yang bukan anggota tetap dapat melihat dan mengerjakan card, tetapi tidak dapat melakukan tindakan merusak seperti mengarsipkan board, menghapus card secara permanen, mengelola label, atau memutus repositori. Pembatasan tersebut ditegakkan pada service PermissionService melalui pemeriksaan peran yang sama untuk seluruh endpoint.",
    { after: 100 }
  ),
  subsub("3.2.5 Use Case Sistem"),
  body(
    "Sistem memiliki tiga aktor pengguna, yaitu Super Admin, Admin, dan Member, serta satu aktor pendukung berupa server Gitea. Super Admin mengelola akun pengguna dan konfigurasi Gitea. Admin mengelola workspace, board, dan card serta memantau audit. Member mengerjakan card, menulis dokumentasi, dan memberi persetujuan review. Hubungan aktor dengan fungsi sistem ditunjukkan pada Gambar 3.4, sedangkan daftar use case beserta keluarannya disajikan pada Tabel 3.5.",
    { after: 60 }
  ),
  ...figure("01-use-case.png", "Gambar 3.4 Use Case Diagram Sistem Sprintly"),
  tableCaption("Tabel 3.5 Daftar Use Case Sistem Sprintly"),
  table(["Kode", "Aktor", "Use Case", "Keluaran"], tabelUseCase, [800, 1400, 2400, 1523], {
    align: [AlignmentType.CENTER, AlignmentType.LEFT, AlignmentType.LEFT, AlignmentType.LEFT],
  }),
  body("", { after: 0 }),
  subsub("3.2.6 Alur Sinkronisasi Gitea"),
  body(
    "Sinkronisasi berjalan dua arah. Pada arah pertama, aplikasi menarik daftar repositori dari setiap organisasi Gitea yang dikonfigurasi, lalu membuat atau memperbarui workspace, membuat board awal “Sprint 1 - nama repo” beserta empat status, dan menghapus workspace yang repositorinya sudah tidak ada. Penghapusan hanya dijalankan bila seluruh organisasi berhasil dibaca, sehingga kegagalan API tidak menghapus data. Setiap workspace menyimpan cabang utama repositori agar daftar commit dan tautan checklist memakai cabang yang benar.",
    { after: 100 }
  ),
  body(
    "Pada arah kedua, Gitea mengirim webhook ketika issue dibuka. Aplikasi memverifikasi tanda tangan, mencari workspace yang sesuai dengan pemilik dan nama repositori, lalu membuat card pada kolom To Do beserta tautan issue dan catatan aktivitas. Pencegahan duplikasi dilakukan melalui tabel gitea_links yang menyimpan pasangan card, nomor issue, dan repositori, sehingga webhook berulang tidak menggandakan card. Alur tersebut ditunjukkan pada Gambar 3.5.",
    { after: 60 }
  ),
  ...figure("05-alur-sinkronisasi.png", "Gambar 3.5 Alur Sinkronisasi Repositori dan Webhook Gitea"),
  subsub("3.2.7 Gate Review"),
  body(
    "Gate review mengatur perpindahan card dari kolom Review / Testing ke Done. Aplikasi mengambil status commit dan hasil review pull request dari Gitea, lalu menyimpannya pada tabel card_review_states. Pull request dicari dari tautan langsung, atau dari pull request yang menyebut nomor issue terkait. Bila terdapat pemeriksaan yang gagal atau reviewer meminta perubahan, card dikembalikan ke In Progress dan notifikasi dikirim. Bila pemeriksaan masih berjalan atau persetujuan belum lengkap, card tetap berada pada tahap Review / Testing.",
    { after: 100 }
  ),
  body(
    "Selain gate Gitea, tahap Review / Testing memiliki panel persetujuan assignee. Setiap assignee dapat memilih setuju atau tidak setuju beserta catatan. Penolakan satu assignee langsung mengembalikan card ke In Progress dan mengalahkan hasil pemeriksaan yang lulus. Sebaliknya, persetujuan seluruh assignee mengizinkan card masuk Done meskipun pemeriksaan masih tertunda. Bila tidak ada data Gitea sama sekali, card boleh dipindah secara manual dan kejadian tersebut dicatat sebagai bypass. Owner atau Admin workspace dapat memaksa perpindahan ke Done dengan alasan minimal lima karakter yang dicatat pada audit. Alur gate review ditunjukkan pada Gambar 3.6 dan matriks keputusannya disajikan pada Tabel 3.6.",
    { after: 60 }
  ),
  ...figure("04-alur-gate-review.png", "Gambar 3.6 Alur Gate Review Gitea pada Tahap Review / Testing"),
  tableCaption("Tabel 3.6 Matriks Keputusan Gate Review"),
  table(["Kondisi", "Keputusan", "Verdict", "Tindakan Sistem"], tabelGate, [2100, 1300, 1100, 1623], {
    align: [AlignmentType.LEFT, AlignmentType.CENTER, AlignmentType.CENTER, AlignmentType.LEFT],
  }),
  body("", { after: 0 }),
  subsub("3.2.8 Rancangan Basis Data"),
  body(
    "Data disimpan pada dua puluh empat tabel domain yang saling berelasi dari peran pengguna sampai aktivitas card. Diagram Entity Relationship (ERD) ditampilkan dalam tiga bagian agar seluruh tabel dan relasi terbaca jelas. Gambar 3.7 menampilkan pengguna, workspace, board, status, dan label; Gambar 3.8 menampilkan card, checklist, time entry, dan activity_log; Gambar 3.9 menampilkan review, persetujuan assignee, dan integrasi Gitea. Setiap diagram memuat atribut kunci, penanda primary key dan foreign key, serta kardinalitas relasi antartabel. Satu peran menaungi banyak pengguna, satu pengguna memiliki banyak workspace, satu workspace memiliki banyak board, satu board memiliki empat status, dan satu status menampung banyak card. Aturan penghapusan kunci asing yang menjaga konsistensi data disajikan pada Tabel 3.7.",
    { after: 60 }
  ),
  ...figure("03-relasi-data.png", "Gambar 3.7 Entity Relationship Diagram Bagian 1: Pengguna, Workspace, Board, dan Status"),
  ...figure("03b-erd-card.png", "Gambar 3.8 Entity Relationship Diagram Bagian 2: Card, Checklist, dan Aktivitas"),
  ...figure("03c-erd-review.png", "Gambar 3.9 Entity Relationship Diagram Bagian 3: Review dan Integrasi Gitea"),
  tableCaption("Tabel 3.7 Kunci Asing dan Relasi Antar Tabel"),
  table(["Relasi", "Kunci Asing", "Aturan"], tabelRelasi, [2200, 1900, 2023]),
  body("", { after: 0 }),
  subsub("3.2.9 Rancangan Antarmuka dan Halaman"),
  body(
    "Antarmuka terdiri atas empat belas halaman yang dibagi menurut peran. Halaman portal menampilkan ringkasan pekerjaan sesuai peran, halaman workspace menampilkan daftar workspace beserta board, halaman board menampilkan empat kolom status, dan halaman card menampilkan detail pekerjaan beserta panel review. Pemetaan halaman beserta rute dan komponennya disajikan pada Tabel 3.8.",
    { after: 0 }
  ),
  tableCaption("Tabel 3.8 Pemetaan Halaman Aplikasi"),
  table(["Halaman", "Rute", "Komponen", "Akses"], tabelHalaman, [1500, 1900, 1673, 1050]),
  body("", { after: 0 }),
  subsub("3.2.10 Rancangan API"),
  body(
    "Aplikasi menyediakan 109 rute API yang dikelompokkan menurut modul. Seluruh rute memerlukan token JWT kecuali endpoint kesehatan, webhook Gitea, dan alur otorisasi OAuth. Bentuk kesalahan mengikuti pola yang sama, yaitu objek error beserta daftar rincian kesalahan per field. Kelompok endpoint disajikan pada Tabel 3.9.",
    { after: 0 }
  ),
  tableCaption("Tabel 3.9 Kelompok Endpoint API"),
  table(["Grup", "Endpoint", "Fungsi"], tabelApi, [1100, 3400, 1623]),
  body("", { after: 0 }),
  subsub("3.2.11 Kebutuhan Non-Fungsional"),
  body(
    "Kebutuhan non-fungsional mengatur mutu sistem di luar fitur. Kebutuhan ini mencakup kinerja, keamanan, ketersediaan, keterpeliharaan, kemudahan pakai, kompatibilitas, dan retensi data. Rincian kebutuhan non-fungsional disajikan pada Tabel 3.10.",
    { after: 0 }
  ),
  tableCaption("Tabel 3.10 Kebutuhan Non-Fungsional"),
  table(["Aspek", "Kebutuhan", "Pemenuhan"], tabelNfr, [1400, 3000, 1723]),
  body("", { after: 0 }),
  subsub("3.2.12 Penjadwalan Tugas Otomatis"),
  body(
    "Sistem menjalankan beberapa tugas otomatis untuk menjaga data tetap mutakhir dan meringankan pekerjaan manual. Pengingat tenggat dan pembersihan arsip dijadwalkan melalui Laravel Scheduler dan dijalankan tanpa tumpang tindih, sedangkan gate review Gitea dijalankan saat detail card dibuka. Rincian penjadwalan disajikan pada Tabel 3.11.",
    { after: 0 }
  ),
  tableCaption("Tabel 3.11 Penjadwalan Tugas Otomatis"),
  table(["Perintah", "Jadwal", "Fungsi"], tabelJadwal, [2300, 1600, 2223]),
  body("", { after: 0 }),
];

/* ------------------------------------------------------------------- BAB IV */

const tabelLingkungan = [
  ["Bahasa pemrograman", "PHP 8.5.13 dan TypeScript 5.9"],
  ["Kerangka kerja", "Laravel 13.46, React 19.3, Inertia 3.11, Tailwind CSS 4.3"],
  ["Basis data", "PostgreSQL (produksi), SQLite dalam memori (pengujian)"],
  ["Autentikasi", "JSON Web Token HS256"],
  ["Integrasi", "Gitea REST API, OAuth 2.0, dan webhook HMAC SHA-256"],
  ["Surel", "SMTP Gmail (smtp.gmail.com:587, TLS)"],
  ["Pengujian", "Pest 5, PHPStan, dan pemeriksaan tipe TypeScript"],
  ["Penjadwalan", "Gate review on-demand, pengingat tenggat harian 01.00, pembersihan arsip akhir bulan 02.00"],
  ["Pemantauan", "Laravel Pulse (dashboard /pulse, khusus Super Admin)"],
  ["Build aset", "Vite 8 dan Wayfinder"],
];

const tabelUjiFungsi = [
  ["Autentikasi", "Registrasi, login benar, dan login salah", "Sesuai", "AuthenticationTest"],
  ["Autentikasi", "Token tidak sah dan akun nonaktif ditolak", "Sesuai", "AuthenticationTest"],
  ["Autentikasi", "Verifikasi surel, kirim ulang verifikasi, serta lupa dan reset kata sandi", "Sesuai", "AuthenticationTest"],
  ["Sinkronisasi", "Repositori baru menjadi workspace, board, dan empat status", "Sesuai", "WorkspaceSyncTest"],
  ["Sinkronisasi", "Kegagalan API tidak menghapus workspace", "Sesuai", "WorkspaceSyncTest"],
  ["Impor issue", "Issue dibuka menjadi card pada kolom To Do", "Sesuai", "GiteaAutoImportTest"],
  ["Impor issue", "Webhook berulang tidak menggandakan card", "Sesuai", "GiteaAutoImportTest"],
  ["Board", "Empat status tetap terbentuk pada board baru", "Sesuai", "BoardDefaultStatusesTest"],
  ["Card", "Perubahan status, label, pengerja, checklist, dan komentar", "Sesuai", "TaskManagerApiTest"],
  ["Gate review", "CI gagal mengembalikan card ke In Progress", "Sesuai", "GiteaReviewGateTest"],
  ["Gate review", "Permintaan Done tanpa syarat ditolak dengan kode 422", "Sesuai", "GiteaReviewGateTest"],
  ["Persetujuan", "Penolakan assignee mengembalikan card ke In Progress", "Sesuai", "CardApprovalTest"],
  ["Checklist", "Butir checklist tertaut commit selesai otomatis", "Sesuai", "ChecklistCommitLinkTest"],
  ["Arsip", "Pemulihan dan penghapusan permanen sesuai hak akses", "Sesuai", "WorkspacePermissionTest"],
  ["Audit", "Member ditolak, Admin memperoleh log terpaginasikan", "Sesuai", "AuditLogTest"],
  ["Pengguna", "Super Admin membuat akun, menonaktifkannya, dan mengirim ulang verifikasi", "Sesuai", "SuperAdminUserTest"],
  ["Surel", "Status dan uji pengiriman SMTP Gmail dari halaman pengaturan", "Sesuai", "SuperAdminMailTest"],
  ["Penjadwalan", "Pengingat tenggat dan pembersihan arsip berjalan sesuai aturan", "Sesuai", "Console"],
];

const tabelUjiOtomatis = [
  ["PageRenderTest", "Render seluruh halaman portal dan halaman publik", "18", "192"],
  ["AuthenticationTest", "Registrasi, verifikasi surel, login, Ingat saya, token, OAuth, dan reset kata sandi", "16", "61"],
  ["GiteaReviewGateTest", "Verdict gate review, bypass, override, dan sinkronisasi on-demand", "15", "42"],
  ["GiteaOAuthTest", "Alur otorisasi, callback, tautkan, dan putus akun Gitea", "11", "69"],
  ["DashboardTest", "Dashboard Super Admin, Admin, dan Member", "10", "150"],
  ["SuperAdminUserTest", "Manajemen pengguna, kirim ulang verifikasi, dan penjagaan Super Admin aktif", "10", "36"],
  ["ProfileTest", "Profil pengguna, statistik, dan sinkronisasi Gitea", "8", "50"],
  ["WorkspacePermissionTest", "Matriks hak akses owner, admin, dan member", "7", "20"],
  ["TaskManagerApiTest", "CRUD board, card, label, komentar, checklist", "6", "87"],
  ["NewFeaturesTest", "Fitur arsip, waktu, notifikasi, dan dokumen", "6", "85"],
  ["CardApprovalTest", "Vote assignee dan pengembalian card", "6", "53"],
  ["WorkspaceSyncTest", "Sinkronisasi, pembaruan, dan prune workspace", "6", "36"],
  ["AuditLogTest", "Filter, paginasi, dan pembatasan akses audit", "6", "28"],
  ["CreateSuperAdminTest", "Pembuatan Super Admin pertama melalui command", "5", "24"],
  ["CardAttachmentTest", "Unggah, unduh, dan hapus lampiran card", "4", "42"],
  ["WorkspaceProfileTest", "Profil workspace, anggota, dan daftar organisasi", "4", "35"],
  ["ChecklistCommitLinkTest", "Tautan butir checklist ke commit Gitea", "4", "33"],
  ["RemoveCardsWithoutCreatorTest", "Perintah pembersihan card tanpa pembuat", "4", "16"],
  ["RoleTest", "Resolusi peran global dan peran workspace", "4", "14"],
  ["WorkspaceAutoJoinTest", "Anggota workspace tercatat otomatis saat kontribusi", "4", "14"],
  ["SuperAdminMailTest", "Status dan uji pengiriman surel SMTP Gmail", "4", "10"],
  ["PruneArchivesTest", "Retensi arsip dan opsi dry-run", "3", "12"],
  ["SendDueRemindersTest", "Pengingat tenggat harian", "3", "9"],
  ["PulseAccessTest", "Akses dashboard monitoring Laravel Pulse", "3", "8"],
  ["ScheduledJobsTest", "Jadwal scheduler hemat CPU dan sinkronisasi on-demand", "3", "5"],
  ["OrganizationProfileTest", "Profil organisasi berisi workspace tersinkron", "2", "21"],
  ["HealthTest", "Endpoint kesehatan", "2", "17"],
  ["DashboardOrganizationTest", "Filter organisasi dan aktivitas terbaru dashboard", "2", "14"],
  ["AdminDashboardTest", "Tabel workspace, board, dan anggota", "2", "13"],
  ["GiteaAutoImportTest", "Impor otomatis issue dan anti-duplikasi", "2", "11"],
  ["DatabaseSeederTest", "Akun demo dan data contoh hasil seeder", "1", "16"],
  ["BoardDefaultStatusesTest", "Empat status tetap pada board baru", "1", "9"],
  ["WorkspaceArchiveCountTest", "Jumlah arsip per workspace", "1", "3"],
  ["ExampleTest (Feature)", "Render halaman dasar", "1", "1"],
  ["ExampleTest (Unit)", "Pemeriksaan dasar", "1", "1"],
  ["Total", "Seluruh tes otomatis", "185", "1237"],
];

const babEmpat = [
  bab("BAB IV HASIL DAN PEMBAHASAN"),
  sub("4.1 Hasil Kerja Praktik"),
  body(
    "Sistem Sprintly berhasil dibangun dan dijalankan pada lingkungan pengembangan. Hasil utama berupa aplikasi web dengan portal Super Admin, Admin, dan Member, board Kanban empat kolom, halaman detail card, dokumentasi per workspace, halaman arsip, notifikasi, audit trail, pengelolaan pengguna oleh Super Admin, verifikasi akun melalui surel SMTP Gmail, serta fitur lupa dan reset kata sandi.",
    { after: 100 }
  ),
  subsub("4.1.1 Lingkungan Implementasi"),
  tableCaption("Tabel 4.1 Lingkungan Implementasi"),
  table(["Komponen", "Keterangan"], tabelLingkungan, [1900, 4223]),
  body("", { after: 0 }),
  subsub("4.1.2 Tampilan Board Kanban"),
  body(
    "Board menampilkan empat kolom tetap beserta jumlah card pada setiap kolom. Setiap card menunjukkan judul, prioritas, pembuat atau penanda Gitea, dan avatar pengerja. Toolbar menyediakan pencarian serta filter prioritas, label, pengerja, dan tenggat. Perpindahan status dilakukan dari halaman detail card, bukan dengan menyeret card, sehingga setiap perubahan dapat diperiksa oleh gate review. Tampilan board ditunjukkan pada Gambar 4.1.",
    { after: 60 }
  ),
  ...figure("06-tampilan-board.png", "Gambar 4.1 Tampilan Board Kanban"),
  subsub("4.1.3 Tampilan Halaman Detail Card"),
  body(
    "Halaman detail card memuat judul, status, deskripsi, checklist, komentar, aktivitas, dan panel properti berisi jadwal, prioritas, pengerja, serta label. Pada tahap Review / Testing muncul dua panel tambahan, yaitu ringkasan pemeriksaan Gitea dan panel persetujuan assignee. Tombol perpindahan status berada di bagian bawah halaman dan setiap butir checklist dapat ditautkan ke satu atau beberapa commit Gitea. Tampilan halaman detail card ditunjukkan pada Gambar 4.2.",
    { after: 60 }
  ),
  ...figure("07-tampilan-card.png", "Gambar 4.2 Tampilan Halaman Detail Card"),
  subsub("4.1.4 Hasil Pengujian Fungsional"),
  body(
    "Pengujian fungsional dilakukan pada alur utama dengan data uji yang mewakili kondisi nyata. Setiap skenario dijalankan melalui antarmuka dan diperiksa juga melalui tes otomatis yang sesuai. Hasil pengujian fungsional dirangkum pada Tabel 4.2.",
    { after: 0 }
  ),
  tableCaption("Tabel 4.2 Hasil Pengujian Fungsional"),
  table(["Fungsi", "Skenario", "Hasil", "Bukti"], tabelUjiFungsi, [1150, 1950, 800, 2173], {
    size: 17,
    align: [AlignmentType.LEFT, AlignmentType.LEFT, AlignmentType.CENTER, AlignmentType.LEFT],
  }),
  body("", { after: 0 }),
  subsub("4.1.5 Hasil Tes Otomatis"),
  body(
    "Seluruh tes otomatis dijalankan dengan perintah php artisan test. Hasilnya, 185 tes dengan 1237 assertion dinyatakan lulus tanpa kegagalan. Rincian jumlah tes dan assertion per berkas disajikan pada Tabel 4.3.",
    { after: 0 }
  ),
  tableCaption("Tabel 4.3 Rincian Tes Otomatis"),
  table(["Berkas Tes", "Cakupan", "Tes", "Assert."], tabelUjiOtomatis, [2700, 2000, 650, 773], {
    size: 15,
    align: [AlignmentType.LEFT, AlignmentType.LEFT, AlignmentType.CENTER, AlignmentType.CENTER],
    boldRows: [tabelUjiOtomatis.length - 1],
  }),
  body("", { after: 0 }),
  body(
    "Selain pengujian tersebut, analisis statis dengan PHPStan tidak menemukan kesalahan, pemeriksaan tipe TypeScript bersih, dan proses build aset berhasil dijalankan.",
    { after: 100 }
  ),
  sub("4.2 Analisa dan Pembahasan"),
  body(
    "Integrasi Gitea memberi tiga manfaat utama. Pertama, workspace tidak perlu dibuat manual sehingga data repositori selalu sejalan dengan Gitea. Kedua, issue yang dibuka tim langsung menjadi card sehingga tidak ada pekerjaan yang hanya tercatat di percakapan. Ketiga, gate review mencegah card dinyatakan selesai sebelum pemeriksaan CI dan persetujuan reviewer terpenuhi.",
    { after: 100 }
  ),
  body(
    "Penggunaan empat status tetap menyederhanakan tampilan dan melatih tim bekerja dengan alur yang sama. Perpindahan status melalui halaman card membuat setiap perubahan tercatat pada audit beserta pelakunya. Kelemahan pendekatan ini adalah penambahan status baru tidak dimungkinkan tanpa perubahan kode, sehingga sistem kurang luwes bagi tim yang memiliki alur berbeda.",
    { after: 100 }
  ),
  body(
    "Aturan gate review dirancang berlapis. Pemeriksaan CI dan review pull request menjadi sumber kebenaran pertama, sedangkan persetujuan assignee menjadi kendali mutu dari sisi pelaksana. Penolakan assignee sengaja ditempatkan lebih tinggi daripada hasil pemeriksaan yang lulus agar tim tetap dapat menahan pekerjaan yang belum layak. Sebaliknya, persetujuan seluruh assignee memberi jalan keluar ketika repositori belum mengaktifkan CI sehingga pekerjaan tidak tertahan tanpa alasan.",
    { after: 100 }
  ),
  body(
    "Kendala yang ditemui adalah ketergantungan pada ketersediaan server Gitea dan belum aktifnya CI pada sebagian repositori. Kendala tersebut diatasi dengan aturan adaptif, yaitu card boleh dipindah ke Done bila tidak ada data Gitea, dan dengan tombol pemeriksaan ulang manual pada panel card. Setiap bypass dan override dicatat pada audit agar tetap dapat ditelusuri. Kendala lain adalah belum tersedianya pengujian antarmuka otomatis, sehingga pengujian tampilan masih dilakukan secara manual.",
    { after: 100 }
  ),
];

const babLima = [
  bab("BAB V PENUTUP"),
  sub("5.1 Kesimpulan"),
  bullet("Sistem manajemen proyek berbasis Kanban dengan integrasi Gitea berhasil dirancang dan dibangun pada CV AGSATU menggunakan Laravel 13, React 19, Inertia, dan PostgreSQL."),
  bullet("Sinkronisasi repositori dan impor issue Gitea berjalan otomatis serta idempoten sehingga workspace dan card selalu sejalan dengan repositori, dan kegagalan API tidak menghapus data."),
  bullet("Gate review berhasil menahan card pada tahap Review / Testing sampai pemeriksaan CI dan persetujuan reviewer atau assignee terpenuhi, lalu mengembalikan card ke In Progress ketika pemeriksaan gagal atau assignee menolak."),
  bullet("Seluruh 185 tes otomatis dengan 1237 assertion lulus, analisis statis bersih, dan pemeriksaan tipe TypeScript tidak menemukan kesalahan."),
  sub("5.2 Saran"),
  bullet("Aktivasi integrasi berkelanjutan dan reviewer pada seluruh repositori Gitea agar gate review bekerja penuh."),
  bullet("Penambahan pengujian antarmuka otomatis untuk alur login, board, dan card."),
  bullet("Penambahan laporan produktivitas dan ekspor data agar pimpinan memperoleh ringkasan berkala."),
  bullet("Penambahan pengaturan status board agar tim lain dapat menyesuaikan alur kerja tanpa perubahan kode."),
];

const lampiran = [
  bab("LAMPIRAN"),
  sub("Lampiran 1 Foto Dokumentasi Kegiatan Kerja Praktik"),
  body(
    "Bagian ini memuat foto kegiatan selama pelaksanaan Kerja Praktik di CV AGSATU Kediri. Setiap foto diberi keterangan sesuai kegiatan yang ditunjukkan.",
    { after: 120 }
  ),
  table(
    [],
    [
      ["(tempel foto kegiatan 1)", "(tempel foto kegiatan 2)"],
      ["Keterangan: ..................................", "Keterangan: .................................."],
      ["(tempel foto kegiatan 3)", "(tempel foto kegiatan 4)"],
      ["Keterangan: ..................................", "Keterangan: .................................."],
    ],
    [Math.round(CONTENT_WIDTH / 2), Math.round(CONTENT_WIDTH / 2)],
    { align: [AlignmentType.CENTER, AlignmentType.CENTER] }
  ),
];

/* ------------------------------------------------------------------ document */

const romanFooter = new Footer({
  children: [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 18 })],
    }),
  ],
});

const decimalFooter = new Footer({
  children: [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 18 })],
    }),
  ],
});

const doc = new Document({
  creator: NAMA,
  title: "Laporan Kerja Praktik",
  description: JUDUL,
  styles: {
    default: {
      document: {
        run: { font: FONT, size: SIZE },
        paragraph: { spacing: { line: 240, before: 0, after: 0 } },
      },
      heading1: {
        run: { font: FONT, size: 24, bold: true },
        paragraph: {
          spacing: { before: 0, after: 240, line: 240 },
          alignment: AlignmentType.CENTER,
          keepNext: true,
          outlineLevel: 0,
        },
      },
      heading2: {
        run: { font: FONT, size: 20, bold: true },
        paragraph: {
          spacing: { before: 200, after: 100, line: 240 },
          keepNext: true,
          outlineLevel: 1,
        },
      },
      heading3: {
        run: { font: FONT, size: 20, bold: true, italics: true },
        paragraph: {
          spacing: { before: 140, after: 80, line: 240 },
          keepNext: true,
          outlineLevel: 2,
        },
      },
    },
  },
  numbering: {
    config: [
      {
        reference: "poin",
        levels: [
          {
            level: 0,
            format: LevelFormat.BULLET,
            text: "\u2022",
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 425, hanging: 227 } } },
          },
          {
            level: 1,
            format: LevelFormat.BULLET,
            text: "\u2013",
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 850, hanging: 227 } } },
          },
        ],
      },
    ],
  },
  sections: [
    {
      properties: {
        page: {
          size: { width: PAGE_WIDTH, height: PAGE_HEIGHT },
          margin: { top: 0, bottom: 0, left: mm(20), right: mm(20) },
        },
      },
      children: cover,
    },
    {
      properties: {
        type: "nextPage",
        page: {
          size: { width: PAGE_WIDTH, height: PAGE_HEIGHT },
          margin: MARGIN,
          pageNumbers: { start: 1, formatType: NumberFormat.LOWER_ROMAN },
        },
      },
      footers: { default: romanFooter },
      children: [
        ...halamanPengesahanPens,
        pageBreak(),
        ...halamanPengesahanPerusahaan,
        pageBreak(),
        ...abstrak,
        pageBreak(),
        ...kataPengantar,
        pageBreak(),
        ...daftarIsi,
        pageBreak(),
        ...daftarGambar,
        pageBreak(),
        ...daftarTabel,
        pageBreak(),
        ...daftarLampiran,
      ],
    },
    {
      properties: {
        type: "nextPage",
        page: {
          size: { width: PAGE_WIDTH, height: PAGE_HEIGHT },
          margin: MARGIN,
          pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL },
        },
      },
      footers: { default: decimalFooter },
      children: [...babSatu, ...babDua, ...babTiga, ...babEmpat, ...babLima, ...lampiran],
    },
  ],
});

const EXTRA_KEYS = [
  "Tabel 2.1 Identitas CV AGSATU",
  "Tabel 3.1 Tumpukan Teknologi Sistem Sprintly",
  "Tabel 3.2 Kebutuhan Fungsional Sistem Sprintly",
  "Tabel 3.3 Peran Global dan Izin Akses",
  "Tabel 3.4 Matriks Hak Akses per Aksi",
  "Tabel 3.5 Daftar Use Case Sistem Sprintly",
  "Tabel 3.6 Matriks Keputusan Gate Review",
  "Tabel 3.7 Kunci Asing dan Relasi Antar Tabel",
  "Tabel 3.8 Pemetaan Halaman Aplikasi",
  "Tabel 3.9 Kelompok Endpoint API",
  "Tabel 3.10 Kebutuhan Non-Fungsional",
  "Tabel 3.11 Penjadwalan Tugas Otomatis",
  "Tabel 4.1 Lingkungan Implementasi",
  "Tabel 4.2 Hasil Pengujian Fungsional",
  "Tabel 4.3 Rincian Tes Otomatis",
  "Gambar 3.1 Arsitektur Sistem Sprintly",
  "Gambar 3.2 Diagram Konteks DFD Sistem Sprintly",
  "Gambar 3.3 Data Flow Diagram Level 1 Sistem Sprintly",
  "Gambar 3.4 Use Case Diagram Sistem Sprintly",
  "Gambar 3.5 Alur Sinkronisasi Repositori dan Webhook Gitea",
  "Gambar 3.6 Alur Gate Review Gitea pada Tahap Review / Testing",
  "Gambar 3.7 Entity Relationship Diagram Bagian 1: Pengguna, Workspace, Board, dan Status",
  "Gambar 3.8 Entity Relationship Diagram Bagian 2: Card, Checklist, dan Aktivitas",
  "Gambar 3.9 Entity Relationship Diagram Bagian 3: Review dan Integrasi Gitea",
  "Gambar 4.1 Tampilan Board Kanban",
  "Gambar 4.2 Tampilan Halaman Detail Card",
];

Packer.toBuffer(doc).then((buffer) => {
  fs.writeFileSync(OUT, buffer);
  execFileSync("python3", [path.join(__dirname, "normalize-ooxml.py"), OUT], { stdio: "inherit" });
  execFileSync("python3", [path.join(__dirname, "add-toc-field.py"), OUT], { stdio: "inherit" });
  execFileSync("python3", [path.join(__dirname, "normalize-ooxml.py"), OUT], { stdio: "inherit" });
  const entries = [
    ...TOC.map(([level, text, key]) => ({ level, text, key })),
    ...[...EXTRA_KEYS, "Lampiran 1 Foto Dokumentasi Kegiatan Kerja Praktik"].map((text) => ({
      level: 0,
      text,
      key: text,
    })),
  ];
  fs.writeFileSync(ENTRIES_FILE, JSON.stringify(entries, null, 2));
  console.log(`written: ${OUT} (${Math.round(fs.statSync(OUT).size / 1024)} KB)`);
});
