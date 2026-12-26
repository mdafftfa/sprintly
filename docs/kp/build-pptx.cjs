/**
 * Build the Kerja Praktik presentation deck for Muhammad Daffa Teuku Filan Alfarizhi.
 * Content mirrors the Sprintly codebase and docs/kp/Buku-KP-3124510006.docx.
 *
 * Usage:
 *   NODE_PATH=/tmp/opencode/deckbuild/node_modules node docs/kp/build-pptx.cjs
 */
const path = require("path");
const fs = require("fs");
const { execFileSync } = require("child_process");
const PptxGenJS = require("pptxgenjs");
const JSZip = require(require.resolve("jszip", { paths: [require.resolve("pptxgenjs")] }));

const OUT = path.join(__dirname, "Presentasi-KP-3124510006.pptx");
const FIG = path.join(__dirname, "figures");
const LOGO = path.join(FIG, "pens-mark.png");

const THEME = {
  name: "Sprintly PENS",
  headFontFace: "Cambria",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "132238",
    lt1: "FFFFFF",
    dk2: "154878",
    lt2: "EDF3F9",
    accent1: "2E6DB4",
    accent2: "F0CA13",
    accent3: "1F9D6B",
    accent4: "C7443E",
    accent5: "64748B",
    accent6: "7A4FBF",
    hlink: "2E6DB4",
    folHlink: "7A4FBF",
  },
};

const C = {
  ink: THEME.colors.dk1,
  white: THEME.colors.lt1,
  blue: THEME.colors.dk2,
  tint: THEME.colors.lt2,
  accent: THEME.colors.accent1,
  yellow: THEME.colors.accent2,
  green: THEME.colors.accent3,
  red: THEME.colors.accent4,
  slate: THEME.colors.accent5,
  violet: THEME.colors.accent6,
  mist: "C3D5E8",
  hairline: "DCE6F0",
  soft: "F4F8FC",
};

const HEAD = THEME.headFontFace;
const BODY = THEME.bodyFontFace;

const pres = new PptxGenJS();
pres.layout = "LAYOUT_WIDE";
pres.theme = { headFontFace: HEAD, bodyFontFace: BODY };
pres.company = "Politeknik Elektronika Negeri Surabaya";
pres.author = "Muhammad Daffa Teuku Filan Alfarizhi";
pres.title = "Sprintly — Rancang Bangun Sistem Manajemen Proyek Berbasis Kanban dengan Integrasi Gitea";

const S = pres.ShapeType;

/* ------------------------------------------------------------------ layouts */

pres.defineSlideMaster({
  title: "COVER",
  background: { color: C.ink },
  objects: [
    { image: { path: LOGO, x: 0.65, y: 0.6, w: 0.83, h: 0.61, objectName: "Logo PENS" } },
    {
      text: {
        text: "LAPORAN KERJA PRAKTIK · 2026",
        options: {
          x: 1.58,
          y: 0.6,
          w: 6.4,
          h: 0.32,
          fontFace: BODY,
          fontSize: 11,
          bold: true,
          color: C.yellow,
          charSpacing: 2,
          margin: 0,
          valign: "middle",
        },
      },
    },
    {
      text: {
        text: "POLITEKNIK ELEKTRONIKA NEGERI SURABAYA",
        options: {
          x: 1.58,
          y: 0.93,
          w: 6.4,
          h: 0.28,
          fontFace: BODY,
          fontSize: 9.5,
          color: "8FA6C2",
          charSpacing: 0.5,
          margin: 0,
          valign: "middle",
        },
      },
    },
    {
      placeholder: {
        options: {
          name: "title",
          type: "title",
          x: 0.65,
          y: 1.78,
          w: 8.3,
          h: 2.4,
          fontFace: HEAD,
          fontSize: 30,
          bold: true,
          color: C.white,
          align: "left",
          valign: "middle",
          margin: 0,
          lineSpacingMultiple: 0.95,
        },
      },
    },
    {
      placeholder: {
        options: {
          name: "body",
          type: "body",
          x: 0.65,
          y: 4.25,
          w: 7.6,
          h: 0.42,
          fontFace: BODY,
          fontSize: 14,
          color: C.mist,
          align: "left",
          valign: "middle",
          margin: 0,
        },
      },
    },
    {
      text: {
        text: "D3 Teknik Informatika (PJJ) · Departemen Teknik Informatika · PENS 2026",
        options: {
          x: 0.65,
          y: 6.95,
          w: 8.2,
          h: 0.3,
          fontFace: BODY,
          fontSize: 9,
          color: "7F97B5",
          margin: 0,
          valign: "middle",
        },
      },
    },
    // Motif: empat kolom status Kanban Sprintly di sisi kanan.
    ...["To Do", "In Progress", "Review / Testing", "Done"].flatMap((label, i) => {
      const y = 1.72 + i * 1.06;
      const dots = [C.accent, C.yellow, C.violet, C.green];
      const sub = ["Belum dikerjakan", "Sedang dikerjakan", "Diperiksa CI & reviewer", "Selesai dan terverifikasi"];
      return [
        {
          rect: {
            x: 9.5,
            y,
            w: 3.18,
            h: 0.92,
            rectRadius: 0.08,
            fill: { color: "1B3153" },
            line: { color: "2C4A70", size: 1 },
            objectName: `Kolom ${label}`,
          },
        },
        {
          rect: {
            x: 9.72,
            y: y + 0.37,
            w: 0.18,
            h: 0.18,
            fill: { color: dots[i] },
            line: { color: dots[i], size: 0 },
          },
        },
        {
          text: {
            text: label,
            options: {
              x: 10.02,
              y: y + 0.16,
              w: 2.52,
              h: 0.3,
              fontFace: BODY,
              fontSize: 12.5,
              bold: true,
              color: C.white,
              valign: "middle",
              margin: 0,
            },
          },
        },
        {
          text: {
            text: sub[i],
            options: {
              x: 10.02,
              y: y + 0.45,
              w: 2.52,
              h: 0.28,
              fontFace: BODY,
              fontSize: 8.5,
              color: "93A9C4",
              valign: "middle",
              margin: 0,
            },
          },
        },
      ];
    }),
  ],
});

pres.defineSlideMaster({
  title: "SECTION",
  background: { color: C.ink },
  objects: [
    { image: { path: LOGO, x: 0.65, y: 0.62, w: 0.69, h: 0.506, objectName: "Logo PENS" } },
    {
      text: {
        text: "SPRINTLY · LAPORAN KERJA PRAKTIK",
        options: {
          x: 1.42,
          y: 0.65,
          w: 6.4,
          h: 0.3,
          fontFace: BODY,
          fontSize: 10,
          bold: true,
          color: C.yellow,
          charSpacing: 2,
          margin: 0,
          valign: "middle",
        },
      },
    },
    {
      placeholder: {
        options: {
          name: "title",
          type: "title",
          x: 0.75,
          y: 2.35,
          w: 11.7,
          h: 1.0,
          fontFace: HEAD,
          fontSize: 40,
          bold: true,
          color: C.white,
          align: "left",
          valign: "middle",
          margin: 0,
        },
      },
    },
    {
      placeholder: {
        options: {
          name: "body",
          type: "body",
          x: 0.75,
          y: 3.5,
          w: 9.8,
          h: 0.75,
          fontFace: BODY,
          fontSize: 17,
          color: C.mist,
          align: "left",
          valign: "top",
          margin: 0,
        },
      },
    },
    ...["To Do", "In Progress", "Review / Testing", "Done"].flatMap((label, i) => {
      const colors = [C.accent, C.yellow, C.violet, C.green];
      return [
        {
          rect: {
            x: 10.4,
            y: 2.52 + i * 0.62,
            w: 0.18,
            h: 0.18,
            fill: { color: colors[i] },
            line: { color: colors[i], size: 0 },
          },
        },
        {
          text: {
            text: label.toUpperCase(),
            options: {
              x: 10.7,
              y: 2.46 + i * 0.62,
              w: 1.9,
              h: 0.3,
              fontFace: BODY,
              fontSize: 9,
              bold: true,
              color: "5E789C",
              charSpacing: 1,
              margin: 0,
              valign: "middle",
            },
          },
        },
      ];
    }),
    {
      text: {
        text: "Kerja Praktik · CV AGSATU Kediri · 2026",
        options: {
          x: 0.75,
          y: 6.95,
          w: 7,
          h: 0.3,
          fontFace: BODY,
          fontSize: 9,
          color: "6C86A6",
          margin: 0,
          valign: "middle",
        },
      },
    },
  ],
});

pres.defineSlideMaster({
  title: "CONTENT",
  background: { color: C.white },
  slideNumber: { x: 12.1, y: 7.04, w: 0.6, h: 0.28, color: C.slate, fontSize: 9, fontFace: BODY, align: "right", margin: 0 },
  objects: [
    {
      placeholder: {
        options: {
          name: "title",
          type: "title",
          x: 0.65,
          y: 0.42,
          w: 10.6,
          h: 0.95,
          fontFace: HEAD,
          fontSize: 29,
          bold: true,
          color: C.ink,
          align: "left",
          valign: "middle",
          margin: 0,
        },
      },
    },
    {
      text: {
        text: "SPRINTLY",
        options: {
          x: 11.3,
          y: 0.6,
          w: 1.4,
          h: 0.3,
          fontFace: BODY,
          fontSize: 10,
          bold: true,
          color: C.blue,
          charSpacing: 2,
          align: "right",
          margin: 0,
          valign: "middle",
        },
      },
    },
    {
      text: {
        text: "Kerja Praktik · Muhammad Daffa Teuku Filan Alfarizhi · NRP 3124510006",
        options: {
          x: 0.65,
          y: 7.04,
          w: 9.5,
          h: 0.28,
          fontFace: BODY,
          fontSize: 9,
          color: C.slate,
          margin: 0,
          valign: "middle",
        },
      },
    },
  ],
});

pres.defineSlideMaster({
  title: "CLOSING",
  background: { color: C.ink },
  objects: [
    { image: { path: LOGO, x: 0.65, y: 0.55, w: 0.79, h: 0.58, objectName: "Logo PENS" } },
    {
      placeholder: {
        options: {
          name: "title",
          type: "title",
          x: 0.75,
          y: 2.45,
          w: 9.4,
          h: 1.15,
          fontFace: HEAD,
          fontSize: 50,
          bold: true,
          color: C.white,
          align: "left",
          valign: "middle",
          margin: 0,
        },
      },
    },
    {
      placeholder: {
        options: {
          name: "body",
          type: "body",
          x: 0.75,
          y: 3.75,
          w: 8.8,
          h: 0.9,
          fontFace: BODY,
          fontSize: 16,
          color: C.mist,
          align: "left",
          valign: "top",
          margin: 0,
        },
      },
    },
    {
      text: {
        text: "Sprintly · Sistem Manajemen Proyek Berbasis Kanban dengan Integrasi Gitea",
        options: {
          x: 0.75,
          y: 6.95,
          w: 9.5,
          h: 0.3,
          fontFace: BODY,
          fontSize: 9,
          color: "7F97B5",
          margin: 0,
          valign: "middle",
        },
      },
    },
  ],
});

/* ------------------------------------------------------------------ helpers */

const freshShadow = () => ({ type: "outer", color: C.ink, opacity: 0.1, blur: 9, offset: 2, angle: 90 });

const card = (slide, { x, y, w, h, fill = C.tint, line = C.hairline, radius = 0.07, shadow = false, objectName }) =>
  slide.addShape(S.roundRect, {
    x,
    y,
    w,
    h,
    rectRadius: radius,
    fill: { color: fill },
    line: { color: line, size: 1 },
    ...(shadow ? { shadow: freshShadow() } : {}),
    objectName,
  });

const heading = (slide, text) => slide.addText(text, { placeholder: "title" });

const bodyText = (slide, text, options = {}) =>
  slide.addText(text, { fontFace: BODY, fontSize: 14, color: C.ink, margin: 0, valign: "top", ...options });

const cardText = (slide, runs, { x, y, w, h, fill, margin = 14, valign = "top", align = "left", line = C.hairline, objectName }) => {
  slide.addShape(S.roundRect, {
    x,
    y,
    w,
    h,
    rectRadius: 0.07,
    fill: { color: fill },
    line: { color: line, size: 1 },
    objectName,
  });
  return slide.addText(runs, {
    x,
    y,
    w,
    h,
    fontFace: BODY,
    margin,
    valign,
    align,
    color: C.ink,
    lineSpacingMultiple: 1.02,
    isTextBox: true,
  });
};

const caption = (slide, text, { x, y, w }) =>
  slide.addText(text, {
    x,
    y,
    w,
    h: 0.28,
    fontFace: BODY,
    fontSize: 9.5,
    italic: true,
    color: C.slate,
    align: "center",
    margin: 0,
    valign: "middle",
    isTextBox: true,
  });

const notes = (slide, text) => slide.addNotes(text);

/* ------------------------------------------------------------------- slides */

// 1 — Cover
pres.addSection({ title: "Pendahuluan" });
const s1 = pres.addSlide({ masterName: "COVER", sectionTitle: "Pendahuluan" });
heading(s1, "Rancang Bangun Sistem Manajemen Proyek Berbasis Kanban dengan Integrasi Gitea pada CV AGSATU Kediri");
s1.addText("Sistem Sprintly · Periode September – Desember 2026", { placeholder: "body" });
s1.addText(
  [
    { text: "Muhammad Daffa Teuku Filan Alfarizhi · NRP 3124510006", options: { fontSize: 13.5, bold: true, color: C.white, breakLine: true } },
    { text: "D3 Teknik Informatika (PJJ) — Departemen Teknik Informatika", options: { fontSize: 11.5, color: C.mist, breakLine: true } },
    { text: "Dosen Pembimbing: Grezio Arifiyan Primajaya, S.Kom., M.Kom.", options: { fontSize: 11.5, color: C.mist } },
  ],
  { x: 0.65, y: 5.3, w: 8.3, h: 1.15, fontFace: BODY, margin: 0, valign: "top", isTextBox: true }
);
notes(
  s1,
  "Selamat pagi/siang. Saya Muhammad Daffa Teuku Filan Alfarizhi, NRP 3124510006, mahasiswa D3 Teknik Informatika PJJ PENS. Presentasi ini membahas hasil Kerja Praktik di CV AGSATU Kediri: merancang dan membangun Sprintly, sistem manajemen proyek berbasis Kanban yang terintegrasi dengan Gitea."
);

// 2 — Agenda
const s2 = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Pendahuluan" });
heading(s2, "Agenda presentasi");
const agenda = [
  ["Latar Belakang & Tujuan", "Masalah tim, rumusan masalah, dan tujuan Kerja Praktik."],
  ["Rancangan Sistem", "Arsitektur, sinkronisasi Gitea, gate review, peran, basis data, dan API."],
  ["Hasil Implementasi", "Board Kanban, halaman detail card, dan tugas otomatis."],
  ["Pengujian", "255 tes otomatis (211 Pest · 22 Vitest · 22 E2E) dan pengujian fungsional."],
  ["Kesimpulan & Saran", "Capaian, keterbatasan, dan langkah pengembangan berikutnya."],
];
agenda.forEach(([title, desc], i) => {
  const y = 1.62 + i * 1.02;
  card(s2, { x: 0.65, y, w: 12.03, h: 0.86, fill: C.soft, line: C.hairline, objectName: `Agenda ${i + 1}` });
  s2.addText(String(i + 1), {
    shape: S.ellipse,
    x: 0.88,
    y: y + 0.19,
    w: 0.48,
    h: 0.48,
    fill: { color: C.blue },
    line: { color: C.blue, size: 0 },
    fontFace: BODY,
    fontSize: 14,
    bold: true,
    color: C.white,
    align: "center",
    valign: "middle",
    margin: 0,
  });
  bodyText(s2, title, { x: 1.58, y: y + 0.2, w: 3.15, h: 0.46, fontSize: 15, bold: true, color: C.ink, valign: "middle" });
  bodyText(s2, desc, { x: 4.85, y: y + 0.2, w: 7.55, h: 0.46, fontSize: 12, color: C.slate, valign: "middle" });
});
notes(
  s2,
  "Presentasi terdiri atas lima bagian. Saya mulai dari masalah dan tujuan, lalu rancangan sistem, hasil implementasi, pengujian, dan diakhiri kesimpulan serta saran."
);

// 3 — Section 01
const s3 = pres.addSlide({ masterName: "SECTION", sectionTitle: "Pendahuluan" });
heading(s3, "01 · Pendahuluan");
s3.addText("Latar belakang, rumusan masalah, dan tujuan Kerja Praktik.", { placeholder: "body" });
notes(s3, "Bagian pertama membahas konteks pekerjaan di CV AGSATU Kediri dan alasan sistem ini dibangun.");

// 4 — Masalah
const s4 = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Pendahuluan" });
heading(s4, "Pekerjaan tim tersebar di dua tempat");
const problems = [
  ["Repositori Gitea", "Kode, issue, commit, dan status CI tersimpan di Gitea."],
  ["Percakapan terpisah", "Penugasan dan pembahasan tugas berjalan di grup chat."],
  ["Pelaporan manual", "Progres pekerjaan direkap manual oleh pimpinan."],
];
problems.forEach(([title, desc], i) => {
  card(s4, { x: 0.65 + i * 4.14, y: 1.62, w: 3.9, h: 1.95, fill: C.tint, line: C.hairline, objectName: `Masalah ${i + 1}` });
  bodyText(s4, title, { x: 0.65 + i * 4.14 + 0.28, y: 1.88, w: 3.35, h: 0.42, fontSize: 16, bold: true, color: C.blue });
  bodyText(s4, desc, { x: 0.65 + i * 4.14 + 0.28, y: 2.4, w: 3.35, h: 0.95, fontSize: 12.5, color: C.ink });
});
card(s4, { x: 0.65, y: 4.2, w: 12.03, h: 2.4, fill: C.ink, line: C.ink, objectName: "Kebutuhan" });
bodyText(s4, "KEBUTUHAN CV AGSATU", { x: 1.0, y: 4.48, w: 6, h: 0.3, fontSize: 10.5, bold: true, color: C.yellow, charSpacing: 1.5 });
bodyText(s4, "Satu papan kerja yang terhubung langsung ke Gitea", {
  x: 1.0,
  y: 4.82,
  w: 11.2,
  h: 0.55,
  fontFace: HEAD,
  fontSize: 23,
  bold: true,
  color: C.white,
});
const chips = ["Workspace otomatis", "Issue menjadi card", "Gate review sebelum Done"];
chips.forEach((label, i) => {
  s4.addText(label, {
    shape: S.roundRect,
    rectRadius: 0.18,
    x: 1.0 + i * 3.75,
    y: 5.62,
    w: 3.45,
    h: 0.58,
    fill: { color: "1E3A5F" },
    line: { color: "2C4A70", size: 1 },
    fontFace: BODY,
    fontSize: 12,
    bold: true,
    color: C.white,
    align: "center",
    valign: "middle",
    margin: 0,
  });
});
notes(
  s4,
  "Pekerjaan tim berjalan di dua tempat: Gitea untuk kode dan issue, serta percakapan terpisah untuk penugasan. Akibatnya pimpinan sulit melihat posisi pekerjaan dan laporan progres harus direkap manual. Karena itu Sprintly dirancang sebagai satu papan Kanban yang terhubung langsung ke Gitea."
);

// 5 — Rumusan & tujuan
const s5 = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Pendahuluan" });
heading(s5, "Rumusan masalah dan tujuan");
card(s5, { x: 0.65, y: 1.6, w: 5.85, h: 5.05, fill: C.tint, line: C.hairline, objectName: "Rumusan Masalah" });
bodyText(s5, "Rumusan Masalah", { x: 1.0, y: 1.88, w: 5.2, h: 0.45, fontSize: 18, bold: true, color: C.blue });
const rumusan = [
  "Bagaimana merancang sistem manajemen proyek berbasis Kanban yang terintegrasi dengan Gitea?",
  "Bagaimana menyinkronkan repositori dan issue Gitea menjadi workspace dan card secara otomatis?",
  "Bagaimana memastikan card hanya dapat masuk kolom Done setelah pemeriksaan CI dan review terpenuhi?",
];
rumusan.forEach((text, i) => {
  const y = 2.55 + i * 1.3;
  s5.addText(String(i + 1), {
    shape: S.ellipse,
    x: 1.0,
    y,
    w: 0.42,
    h: 0.42,
    fill: { color: C.blue },
    line: { color: C.blue, size: 0 },
    fontFace: BODY,
    fontSize: 12.5,
    bold: true,
    color: C.white,
    align: "center",
    valign: "middle",
    margin: 0,
  });
  bodyText(s5, text, { x: 1.58, y: y - 0.05, w: 4.62, h: 1.1, fontSize: 12.5, color: C.ink });
});
card(s5, { x: 6.83, y: 1.6, w: 5.85, h: 5.05, fill: "FBF4D9", line: "EADFAF", objectName: "Tujuan" });
bodyText(s5, "Tujuan", { x: 7.18, y: 1.88, w: 5.2, h: 0.45, fontSize: 18, bold: true, color: C.blue });
const tujuan = [
  ["Sinkronisasi repositori", "Repositori Gitea menjadi workspace beserta board dan empat status tetap."],
  ["Impor issue otomatis", "Issue baru menjadi card pada kolom To Do tanpa duplikasi."],
  ["Gate review berlapis", "Card tertahan di Review / Testing sampai CI dan persetujuan terpenuhi."],
  ["Jejak aktivitas", "Setiap perubahan tercatat dan dapat direkap oleh Admin serta Super Admin."],
];
tujuan.forEach(([title, desc], i) => {
  const y = 2.5 + i * 0.98;
  bodyText(s5, title, { x: 7.18, y, w: 5.1, h: 0.32, fontSize: 13, bold: true, color: C.ink });
  bodyText(s5, desc, { x: 7.18, y: y + 0.32, w: 5.1, h: 0.55, fontSize: 11.5, color: "3D4C60" });
});
notes(
  s5,
  "Tiga rumusan masalah mengarah pada tiga kemampuan inti: Kanban terintegrasi Gitea, sinkronisasi otomatis yang idempoten, dan gate review sebelum card dinyatakan selesai. Tujuan khususnya juga mencakup jejak aktivitas dan rekapitulasi pekerjaan."
);

// 6 — Section 02
pres.addSection({ title: "Rancangan Sistem" });
const s6 = pres.addSlide({ masterName: "SECTION", sectionTitle: "Rancangan Sistem" });
heading(s6, "02 · Rancangan Sistem");
s6.addText("Arsitektur, integrasi Gitea, gate review, peran, basis data, dan API.", { placeholder: "body" });
notes(s6, "Bagian kedua menjelaskan rancangan sistem yang dibangun, mulai dari arsitektur hingga rancangan data.");

// 7 — Arsitektur
const s7 = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Rancangan Sistem" });
heading(s7, "Arsitektur sistem");
s7.addImage({
  path: path.join(FIG, "02-arsitektur.png"),
  x: 0.55,
  y: 1.42,
  w: 3.84,
  h: 5.25,
  sizing: { type: "contain", w: 3.84, h: 5.25 },
  altText: "Diagram arsitektur Sistem Sprintly",
  objectName: "Gambar arsitektur",
});
caption(s7, "Gambar 3.1 Arsitektur Sistem Sprintly", { x: 0.42, y: 6.72, w: 4.1 });
const layers = [
  ["Peramban", "React 19 · TypeScript · Inertia v3", "Tailwind CSS v4 · Radix UI · Vite. Halaman portal per peran, board Kanban, detail card, dan wiki."],
  ["Aplikasi Sprintly", "Laravel 13.46 · PHP 8.5", "Middleware JWT, rate limit, dan role. Controller → Service → Resource; tulis multi-tabel lewat transaksi."],
  ["Layanan data & surel", "PostgreSQL 25 tabel · SMTP Gmail", "Workspace, board, card, review, dokumentasi, audit. SMTP TLS 587 untuk verifikasi, reset, dan pengingat."],
  ["Integrasi Gitea & otomatis", "REST API · OAuth 2.0 · Webhook HMAC", "Gate review on-demand saat card dibuka; pengingat & prune terjadwal; monitoring Pulse; tetap aman saat Gitea gagal."],
];
layers.forEach(([title, tech, desc], i) => {
  const col = i % 2;
  const row = Math.floor(i / 2);
  const x = 4.65 + col * 4.125;
  const y = 1.52 + row * 2.7;
  cardText(
    s7,
    [
      { text: title, options: { fontSize: 15, bold: true, color: C.blue, breakLine: true } },
      { text: tech, options: { fontSize: 10.5, bold: true, color: C.slate, breakLine: true } },
      { text: desc, options: { fontSize: 11.5, color: C.ink } },
    ],
    { x, y, w: 3.9, h: 2.45, fill: C.tint, valign: "middle", objectName: `Lapisan ${i + 1}` }
  );
});
notes(
  s7,
  "Sistem terdiri atas peramban React/Inertia, aplikasi Laravel dengan middleware JWT, rate limit, dan role, serta lapisan service domain yang melakukan operasi tulis multi-tabel secara transaksional. Data tersimpan di PostgreSQL (25 tabel domain) dan surel memakai SMTP Gmail TLS 587. Gitea terhubung lewat REST API, OAuth 2.0, dan webhook HMAC SHA-256. Gate review ditarik saat detail card Review / Testing dibuka (cooldown 60 detik), sementara scheduler hanya menjalankan pengingat tenggat pukul 01.00 dan prune arsip pada hari terakhir bulan. Laravel Pulse memantau request, slow query, exception, cache, queue, dan metrik server. Aplikasi tetap dapat dipakai ketika Gitea tidak tersedia dan kegagalan sinkronisasi tidak menghapus data."
);

// 8 — Tumpukan teknologi
const s8 = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Rancangan Sistem" });
heading(s8, "Tumpukan teknologi");
const stack = [
  ["Laravel 13.46", "Kerangka kerja", "Perutean, Eloquent, validasi, scheduler, antrean."],
  ["PHP 8.5.13", "Bahasa peladen", "Bahasa aplikasi sisi server."],
  ["React 19.3", "Antarmuka", "Komponen SPA dengan Inertia 3.11."],
  ["TypeScript 5.9", "Tipe data", "Pemeriksaan tipe dan Tailwind CSS 4.3."],
  ["PostgreSQL", "Basis data", "Produksi; SQLite dalam memori untuk tes."],
  ["Gitea REST API", "Integrasi", "Repo, issue, commit, CI, wiki; OAuth 2.0."],
  ["Webhook HMAC", "Keamanan", "SHA-256 verifikasi webhook; SMTP Gmail untuk verifikasi surel."],
  ["Pest + Vitest", "Pengujian", "211 Pest · 22 Vitest · 22 Playwright E2E; PHPStan, Pint, Vite 8."],
];
stack.forEach(([name, label, desc], i) => {
  const col = i % 4;
  const row = Math.floor(i / 4);
  const x = 0.65 + col * 3.045;
  const y = 1.6 + row * 2.3;
  card(s8, { x, y, w: 2.88, h: 1.86, fill: C.tint, line: C.hairline, objectName: `Teknologi ${name}` });
  bodyText(s8, label.toUpperCase(), { x: x + 0.22, y: y + 0.24, w: 2.45, h: 0.28, fontSize: 9, bold: true, color: C.accent, charSpacing: 1 });
  bodyText(s8, name, { x: x + 0.22, y: y + 0.6, w: 2.45, h: 0.4, fontFace: HEAD, fontSize: 18, bold: true, color: C.ink });
  bodyText(s8, desc, { x: x + 0.22, y: y + 1.12, w: 2.45, h: 0.62, fontSize: 12.5, color: C.slate });
});
bodyText(s8, "Versi mengikuti composer.json dan package.json pada repositori Sprintly.", {
  x: 0.65,
  y: 6.1,
  w: 12.03,
  h: 0.35,
  fontSize: 10.5,
  italic: true,
  color: C.slate,
});
notes(
  s8,
  "Tumpukan teknologi dipilih agar sesuai dengan keahlian tim dan kebutuhan integrasi. Laravel 13 dan PHP 8.5 di sisi peladen, React 19 dengan Inertia dan TypeScript di antarmuka, PostgreSQL untuk data produksi, serta Pest untuk pengujian."
);

// 9 — Sinkronisasi Gitea
const s9 = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Rancangan Sistem" });
heading(s9, "Repositori menjadi workspace, issue menjadi card");
s9.addImage({
  path: path.join(FIG, "05-alur-sinkronisasi.png"),
  x: 0.55,
  y: 1.42,
  w: 3.74,
  h: 5.25,
  sizing: { type: "contain", w: 3.74, h: 5.25 },
  altText: "Diagram alur sinkronisasi Gitea",
  objectName: "Gambar alur sinkronisasi",
});
caption(s9, "Gambar 3.3 Alur Sinkronisasi Repositori dan Webhook Gitea", { x: 0.42, y: 6.72, w: 4.06 });
const sync = [
  ["Repositori → workspace", "Board “Sprint 1 - nama repo” beserta 4 status tetap dibuat otomatis saat sinkronisasi."],
  ["Issue → card To Do", "Webhook diverifikasi HMAC; tabel gitea_links mencegah duplikasi."],
  ["Gagal API → data aman", "Penghapusan hanya dijalankan bila semua organisasi terbaca."],
];
sync.forEach(([title, desc], i) => {
  const y = 1.6 + i * 1.62;
  cardText(
    s9,
    [
      { text: title, options: { fontSize: 15, bold: true, color: C.blue, breakLine: true } },
      { text: desc, options: { fontSize: 12.5, color: C.ink } },
    ],
    { x: 4.65, y, w: 8.03, h: 1.4, fill: C.tint, valign: "middle", objectName: `Sinkronisasi ${i + 1}` }
  );
});
bodyText(s9, "Sinkronisasi idempoten: dijalankan berulang menghasilkan data yang sama.", {
  x: 4.65,
  y: 6.45,
  w: 8.03,
  h: 0.4,
  fontSize: 11.5,
  italic: true,
  color: C.slate,
});
notes(
  s9,
  "Sinkronisasi berjalan dua arah. Pertama, aplikasi menarik daftar repositori dari organisasi Gitea lalu membuat workspace dan board awal beserta empat status. Kedua, webhook issue baru membuat card di kolom To Do. Permintaan webhook diverifikasi dengan HMAC SHA-256 dan duplikasi dicegah lewat tabel gitea_links. Bila API Gitea gagal, penghapusan dibatalkan agar data tidak hilang."
);

// 10 — Gate review
const s10 = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Rancangan Sistem" });
heading(s10, "Gate review menahan card di Review / Testing");
s10.addImage({
  path: path.join(FIG, "04-alur-gate-review.png"),
  x: 0.55,
  y: 1.42,
  w: 3.79,
  h: 5.25,
  sizing: { type: "contain", w: 3.79, h: 5.25 },
  altText: "Diagram alur gate review Gitea",
  objectName: "Gambar alur gate review",
});
caption(s10, "Gambar 3.4 Alur Gate Review Gitea", { x: 0.42, y: 6.72, w: 4.06 });
const gate = [
  ["Lulus → Done", C.green, "Check success/warning + reviewer APPROVED, atau semua assignee setuju tanpa kegagalan CI."],
  ["Gagal → In Progress", C.red, "Check failure/error atau reviewer minta perubahan; penolakan assignee mengalahkan CI."],
  ["Menunggu", C.yellow, "Check masih pending atau persetujuan belum lengkap; card tetap di Review / Testing dan dicek ulang saat detail card dibuka (cooldown 60 detik)."],
  ["Override & bypass", C.violet, "Owner/Admin memaksa Done dengan alasan ≥5 karakter; tanpa data Gitea → Done manual dan dicatat sebagai bypass di audit."],
];
gate.forEach(([title, dot, desc], i) => {
  const y = 1.5 + i * 1.32;
  card(s10, { x: 4.65, y, w: 8.03, h: 1.18, fill: C.tint, line: C.hairline, objectName: `Gate ${title}` });
  s10.addShape(S.ellipse, { x: 4.87, y: y + 0.24, w: 0.16, h: 0.16, fill: { color: dot }, line: { color: dot, size: 0 } });
  bodyText(s10, title, { x: 5.15, y: y + 0.14, w: 7.3, h: 0.32, fontSize: 13.5, bold: true, color: C.ink });
  bodyText(s10, desc, { x: 5.15, y: y + 0.5, w: 7.3, h: 0.62, fontSize: 11, color: "3D4C60" });
});
notes(
  s10,
  "Gate review menentukan apakah card boleh masuk Done. Bila seluruh check berstatus success atau warning dan reviewer sudah menyetujui, card otomatis masuk Done. Bila ada kegagalan atau reviewer meminta perubahan, card dikembalikan ke In Progress dan notifikasi dikirim. Bila data Gitea belum ada, pemindahan manual diizinkan dan dicatat sebagai bypass; Owner atau Admin juga dapat melakukan override dengan alasan yang tercatat pada audit. Sebelum tahap ini, alur status juga berjenjang: card baru hanya dibuat di To Do, mulai kerja mewajibkan minimal satu checklist, dan pengajuan ke Review / Testing mewajibkan tautan commit Gitea atau PR/issue."
);

// 11 — Peran & hak akses
const s11 = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Rancangan Sistem" });
heading(s11, "Tiga peran global, workspace terbuka");
const roles = [
  ["Super Admin", "Seluruh izin; mengelola pengguna, peran, dan konfigurasi Gitea."],
  ["Admin", "Mengelola board, label, arsip, audit, dan sinkronisasi Gitea."],
  ["Member", "Mengerjakan card, checklist, komentar, wiki, dan time tracking."],
];
roles.forEach(([title, desc], i) => {
  const x = 0.65 + i * 4.14;
  card(s11, { x, y: 1.58, w: 3.9, h: 1.46, fill: C.tint, line: C.hairline, objectName: `Peran ${title}` });
  bodyText(s11, title, { x: x + 0.24, y: 1.76, w: 3.4, h: 0.38, fontSize: 17, fontFace: HEAD, bold: true, color: C.blue });
  bodyText(s11, desc, { x: x + 0.24, y: 2.2, w: 3.42, h: 0.72, fontSize: 11.5, color: C.ink });
});

const headerCell = (text) => ({
  text,
  options: { bold: true, color: C.white, fill: { color: C.blue }, fontSize: 11.5, valign: "middle" },
});
const matrix = [
  ["Kelola pengguna dan peran global", "Ya", "–", "–"],
  ["Board, label, arsip, sinkronisasi Gitea", "Ya", "Ya", "–"],
  ["Card, checklist, komentar, waktu", "Ya", "Ya", "Ya"],
  ["Audit trail dan override ke Done", "Ya", "Ya", "–"],
  ["Monitoring aplikasi (Pulse)", "Ya", "–", "–"],
  ["Melihat dan mengerjakan workspace", "Ya", "Ya", "Ya"],
];
const tableRows = [
  ["Aksi", "Super Admin", "Admin", "Member"].map(headerCell),
  ...matrix.map((row, r) =>
    row.map((value, c) =>
      c === 0
        ? { text: value, options: { color: C.ink, fill: { color: r % 2 ? C.soft : C.white }, fontSize: 11.5, bold: true, valign: "middle" } }
        : {
            text: value,
            options: {
              color: value === "Ya" ? C.blue : C.slate,
              bold: value === "Ya",
              fill: { color: r % 2 ? C.soft : C.white },
              fontSize: 11.5,
              align: "center",
              valign: "middle",
            },
          }
    )
  ),
];
s11.addTable(tableRows, {
  x: 0.65,
  y: 3.4,
  w: 12.03,
  colW: [5.43, 2.2, 2.2, 2.2],
  rowH: [0.44, 0.42, 0.42, 0.42, 0.42, 0.42, 0.42],
  border: { type: "solid", color: C.hairline, pt: 1 },
  fontFace: BODY,
  margin: 7,
  align: "left",
  valign: "middle",
  autoPage: false,
});
bodyText(
  s11,
  "Pengguna non-anggota diperlakukan sebagai member: dapat melihat dan mengerjakan, tetapi aksi merusak ditolak oleh PermissionService.",
  { x: 0.65, y: 6.5, w: 12.03, h: 0.4, fontSize: 10.5, italic: true, color: C.slate }
);
notes(
  s11,
  "Ada tiga peran global: Super Admin, Admin, dan Member. Peran global menentukan portal dan izin umum, sedangkan peran workspace menentukan hak di dalam workspace. Workspace bersifat terbuka bagi pengguna terautentikasi, tetapi aksi merusak seperti menghapus permanen atau mengelola label dibatasi; pengguna yang bukan anggota diperlakukan sebagai member oleh PermissionService. Di halaman board, tombol dan modal Kelola label hanya muncul untuk owner atau Admin, dan endpoint label menolak member. Monitoring aplikasi melalui Laravel Pulse hanya dapat diakses Super Admin. Hapus/arsip card mengikuti pembuat dan peran: pembuat selalu boleh; card buatan Member boleh dihapus Admin/Super Admin; card buatan Admin hanya oleh Admin pembuat atau Super Admin; card buatan Super Admin hanya oleh Super Admin pembuat; card tanpa pembuat (impor Gitea) oleh Admin/Super Admin. Pembuat card juga otomatis menjadi assignee sehingga bisa memberi vote setuju/tidak setuju saat Review / Testing."
);

// 12 — Basis data & API
const s12 = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Rancangan Sistem" });
heading(s12, "25 tabel domain dan 109 endpoint API");
s12.addImage({
  path: path.join(FIG, "03-relasi-data.png"),
  x: 0.55,
  y: 1.42,
  w: 4.02,
  h: 5.25,
  sizing: { type: "contain", w: 4.02, h: 5.25 },
  altText: "Diagram relasi data utama Sprintly",
  objectName: "Gambar relasi data",
});
caption(s12, "Gambar 3.5 Relasi Data Utama Sistem Sprintly", { x: 0.42, y: 6.72, w: 4.1 });
const stats = [
  ["25", "tabel domain", "users → workspaces → boards → statuses → cards → review."],
  ["109", "endpoint /api", "Auth, workspace, board, card, review, Gitea, dan audit."],
  ["21", "halaman aplikasi", "Auth, portal per peran, board, card, profil, organisasi, wiki, arsip, audit, dan pengaturan."],
];
stats.forEach(([num, label, desc], i) => {
  const y = 1.6 + i * 1.65;
  card(s12, { x: 4.65, y, w: 8.03, h: 1.45, fill: C.tint, line: C.hairline, objectName: `Statistik ${label}` });
  bodyText(s12, num, { x: 4.95, y: y + 0.18, w: 1.4, h: 0.95, fontFace: HEAD, fontSize: 36, bold: true, color: C.accent, valign: "middle" });
  bodyText(s12, label.toUpperCase(), { x: 6.4, y: y + 0.22, w: 4.0, h: 0.3, fontSize: 10, bold: true, color: C.slate, charSpacing: 1 });
  bodyText(s12, desc, { x: 6.4, y: y + 0.56, w: 6.0, h: 0.72, fontSize: 11.5, color: C.ink });
});
notes(
  s12,
  "Data disimpan pada 25 tabel domain dengan relasi utama dari peran pengguna sampai aktivitas card; relasi card, checklist, time entry, dan activity_log serta review dan integrasi Gitea dirinci pada diagram ERD lanjutan di laporan. Aplikasi menyediakan 109 rute API yang dikelompokkan menurut modul, serta 21 halaman antarmuka (auth, portal per peran, board, card, profil, organisasi, wiki, arsip, audit, dan pengaturan)."
);

// 13 — Section 03
pres.addSection({ title: "Hasil & Pengujian" });
const s13 = pres.addSlide({ masterName: "SECTION", sectionTitle: "Hasil & Pengujian" });
heading(s13, "03 · Hasil & Pengujian");
s13.addText("Implementasi antarmuka, hasil uji fungsional, dan 255 tes otomatis.", { placeholder: "body" });
notes(s13, "Bagian ketiga menampilkan hasil implementasi dan bukti pengujian.");

// 14 — Implementasi antarmuka
const s14 = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Hasil & Pengujian" });
heading(s14, "Board Kanban dan detail card");
s14.addImage({
  path: path.join(FIG, "06-tampilan-board.png"),
  x: 0.55,
  y: 1.55,
  w: 6.22,
  h: 3.5,
  sizing: { type: "contain", w: 6.22, h: 3.5 },
  altText: "Tampilan board Kanban Sprintly",
  objectName: "Gambar board",
});
caption(s14, "Gambar 4.1 Tampilan Board Kanban", { x: 0.55, y: 5.12, w: 6.22 });
s14.addImage({
  path: path.join(FIG, "07-tampilan-card.png"),
  x: 7.6,
  y: 1.55,
  w: 4.38,
  h: 3.5,
  sizing: { type: "contain", w: 4.38, h: 3.5 },
  altText: "Tampilan halaman detail card Sprintly",
  objectName: "Gambar card",
});
caption(s14, "Gambar 4.2 Tampilan Halaman Detail Card", { x: 7.0, y: 5.12, w: 5.6 });
bodyText(s14, "Alur status berjenjang: card baru di To Do, mulai kerja wajib checklist, ajukan Review wajib tautan commit/PR.", {
  x: 0.65,
  y: 5.55,
  w: 12.0,
  h: 0.38,
  fontSize: 12.5,
  color: C.ink,
});
bodyText(s14, "Panel review muncul pada tahap Review / Testing: ringkasan pemeriksaan CI dan persetujuan assignee.", {
  x: 0.65,
  y: 5.95,
  w: 12.0,
  h: 0.38,
  fontSize: 12.5,
  color: C.ink,
});
bodyText(s14, "Filter board, avatar pembuat/pengerja, dan panel pelacakan waktu (Mulai Timer, entry manual, total durasi) tersedia di antarmuka.", {
  x: 0.65,
  y: 6.35,
  w: 12.0,
  h: 0.38,
  fontSize: 12.5,
  color: C.ink,
});
notes(
  s14,
  "Board menampilkan empat kolom tetap beserta jumlah card pada tiap kolom, dengan filter pencarian, prioritas, label, pengerja, dan tenggat. Halaman detail card memuat deskripsi, checklist, komentar, aktivitas, panel gate review dan persetujuan assignee saat card berada di tahap Review / Testing, serta panel pelacakan waktu dengan tombol Mulai/Hentikan timer dan catatan waktu manual. Card juga menampilkan avatar dan nama pembuat beserta perannya, avatar pengerja, dan badge Gitea. Checklist hanya bisa ditautkan atau dilepas ke commit Gitea saat card berstatus In Progress; checkbox checklist tercentang otomatis saat item ditautkan dan kembali kosong setelah tautan terakhir dilepas. Card baru hanya dibuat di To Do, mulai kerja mewajibkan minimal satu checklist, dan pengajuan ke Review / Testing mewajibkan tautan commit atau PR/issue. Halaman Workspace memakai pagination dan filter server-side agar tetap ringan saat data banyak. Notifikasi yang terkait card dapat diklik untuk membuka halaman card; notifikasi tanpa halaman terkait hanya ditandai sudah dibaca."
);

// 15 — Hasil pengujian
const s15 = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Hasil & Pengujian" });
heading(s15, "255 tes otomatis lulus tanpa kegagalan");
const testStats = [
  ["255", "Tes total"],
  ["1439", "Assertion Pest"],
  ["54", "Berkas tes"],
  ["0", "Gagal"],
];
testStats.forEach(([num, label], i) => {
  const x = 0.65 + (i % 2) * 2.34;
  const y = 1.6 + Math.floor(i / 2) * 1.78;
  card(s15, { x, y, w: 2.18, h: 1.58, fill: C.tint, line: C.hairline, objectName: `Statistik ${label}` });
  bodyText(s15, num, { x: x + 0.2, y: y + 0.18, w: 1.8, h: 0.72, fontFace: HEAD, fontSize: 34, bold: true, color: C.blue, valign: "middle" });
  bodyText(s15, label.toUpperCase(), { x: x + 0.2, y: y + 0.98, w: 1.8, h: 0.32, fontSize: 10, bold: true, color: C.slate, charSpacing: 1 });
});

const testData = [
  {
    name: "Jumlah tes",
    labels: ["Pest (backend & API)", "Vitest (komponen frontend)", "Playwright (E2E)"],
    values: [211, 22, 22],
  },
];
s15.addChart(
  pres.ChartType.bar,
  testData,
  {
    x: 5.35,
    y: 1.5,
    w: 7.35,
    h: 4.95,
    barDir: "bar",
    barGapWidthPct: 60,
    chartColors: [C.blue],
    showTitle: true,
    title: "Distribusi 255 tes per lapisan",
    titleFontFace: BODY,
    titleFontSize: 12,
    titleColor: C.ink,
    titleAlign: "left",
    showLegend: false,
    showValue: true,
    dataLabelPosition: "outEnd",
    dataLabelFontFace: BODY,
    dataLabelFontSize: 10,
    dataLabelColor: C.ink,
    catAxisLabelFontFace: BODY,
    catAxisLabelFontSize: 10,
    catAxisLabelColor: C.ink,
    valAxisLabelFontFace: BODY,
    valAxisLabelFontSize: 9,
    valAxisLabelColor: C.slate,
    valAxisMinVal: 0,
    valAxisMaxVal: 160,
    valAxisMajorUnit: 40,
    valGridLine: { color: "E1E9F2", size: 1 },
    catGridLine: { style: "none" },
    showCatAxisTitle: false,
    showValAxisTitle: false,
  }
);
bodyText(s15, "Pest · Vitest · Playwright · PHPStan bersih · Pint terformat · TypeScript bersih · build Vite berhasil.", {
  x: 0.65,
  y: 6.6,
  w: 12.03,
  h: 0.35,
  fontSize: 10.5,
  italic: true,
  color: C.slate,
});
notes(
  s15,
  "Sebanyak 255 tes otomatis dinyatakan lulus tanpa kegagalan: 211 tes Pest (1439 assertion) untuk backend dan API, 22 tes Vitest untuk komponen frontend, serta 22 tes Playwright E2E untuk alur portal. Sebaran tes Pest mencakup autentikasi dan OAuth, surel SMTP, halaman antarmuka, dashboard, pagination workspace, board dan card, gate review, aturan workflow card, checklist dan tautan commit, assignee otomatis, notifikasi dan navigasi halaman, workspace dan hak akses, pembuatan akun Super Admin melalui command, kesehatan sistem, akses Pulse, penjadwalan tugas, serta audit dan tugas operasional. Analisis statis PHPStan, pemeriksaan tipe TypeScript, dan build aset juga bersih."
);

// 16 — Penjadwalan & kualitas
const s16 = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Hasil & Pengujian" });
heading(s16, "Sinkronisasi reaktif dan tugas terjadwal menjaga data mutakhir");
const scheduler = [
  ["Sync gate review", "Saat card dibuka", "Status CI dan review PR ditarik saat detail card Review / Testing dibuka (cooldown 60 detik)."],
  ["app:send-due-reminders", "Harian 01.00", "Mengirim pengingat untuk card yang mendekati atau melewati tenggat."],
  ["app:prune-archives", "Akhir bulan 02.00", "Menghapus permanen arsip yang melewati retensi 90 hari."],
  ["app:remove-cards-without-creator", "Manual", "Membersihkan card tanpa pembuat: diarsipkan atau dihapus permanen."],
];
scheduler.forEach(([command, when, desc], i) => {
  const x = 0.65 + i * 3.045;
  card(s16, { x, y: 1.6, w: 2.88, h: 2.12, fill: C.tint, line: C.hairline, objectName: `Jadwal ${command}` });
  bodyText(s16, command, { x: x + 0.22, y: 1.8, w: 2.48, h: 0.6, fontSize: 10, bold: true, color: C.accent });
  bodyText(s16, when, { x: x + 0.22, y: 2.4, w: 2.48, h: 0.4, fontFace: HEAD, fontSize: 17, bold: true, color: C.ink });
  bodyText(s16, desc, { x: x + 0.22, y: 2.88, w: 2.48, h: 0.75, fontSize: 11, color: C.slate });
});
card(s16, { x: 0.65, y: 4.05, w: 12.03, h: 2.1, fill: C.ink, line: C.ink, objectName: "Kualitas kode" });
bodyText(s16, "KUALITAS KODE", { x: 1.0, y: 4.38, w: 6, h: 0.3, fontSize: 10.5, bold: true, color: C.yellow, charSpacing: 1.5 });
bodyText(s16, "PHPStan bersih · Pint terformat · TypeScript bersih · build Vite berhasil", {
  x: 1.0,
  y: 4.82,
  w: 11.3,
  h: 0.5,
  fontFace: HEAD,
  fontSize: 20,
  bold: true,
  color: C.white,
});
bodyText(s16, "Analisis statis dan pemeriksaan tipe dijalankan sebelum setiap rilis.", {
  x: 1.0,
  y: 5.5,
  w: 11.3,
  h: 0.35,
  fontSize: 11.5,
  color: C.mist,
});
notes(
  s16,
  "Laravel Scheduler hanya menjalankan pengingat tenggat harian pukul 01.00 dan pembersihan arsip pada hari terakhir setiap bulan pukul 02.00 dengan retensi 90 hari. Gate review Gitea tidak lagi dipolling setiap lima menit; status CI dan review ditarik saat detail card Review / Testing dibuka, dengan cooldown 60 detik agar Gitea tidak dipanggil berulang. Perintah pembersihan card tanpa pembuat dijalankan manual. Kualitas kode dijaga dengan PHPStan, Pint, TypeScript, dan Vite; pipeline CI menjalankan build, TypeScript, Pest, Vitest, dan Playwright."
);

// 17 — Kesimpulan
pres.addSection({ title: "Penutup" });
const s17 = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Penutup" });
heading(s17, "Kesimpulan");
const conclusions = [
  "Sprintly menghubungkan Kanban dengan Gitea: repositori menjadi workspace, issue menjadi card, dan CI/review menjadi syarat Done.",
  "Sinkronisasi idempoten dan tetap aman ketika API Gitea gagal; gate review berlapis: CI, reviewer, assignee, dan override beralasan.",
  "Tiga peran global dengan workspace terbuka; aksi merusak dibatasi oleh PermissionService.",
  "255 tes (211 Pest · 22 Vitest · 22 E2E) lulus; PHPStan, tipe TypeScript, dan build aset bersih.",
];
conclusions.forEach((text, i) => {
  const y = 1.62 + i * 1.27;
  card(s17, { x: 0.65, y, w: 12.03, h: 1.08, fill: i % 2 ? C.soft : C.tint, line: C.hairline, objectName: `Kesimpulan ${i + 1}` });
  s17.addText(String(i + 1), {
    shape: S.ellipse,
    x: 0.9,
    y: y + 0.25,
    w: 0.58,
    h: 0.58,
    fill: { color: i === 3 ? C.green : C.blue },
    line: { color: i === 3 ? C.green : C.blue, size: 0 },
    fontFace: BODY,
    fontSize: 16,
    bold: true,
    color: C.white,
    align: "center",
    valign: "middle",
    margin: 0,
  });
  bodyText(s17, text, { x: 1.75, y: y + 0.14, w: 10.65, h: 0.82, fontSize: 13.5, color: C.ink, valign: "middle" });
});
notes(
  s17,
  "Kesimpulannya, Sprintly berhasil menghubungkan papan Kanban dengan Gitea secara otomatis dan aman. Gate review memastikan card tidak masuk Done sebelum pemeriksaan dan persetujuan terpenuhi. Seluruh fungsi utama dibuktikan dengan 255 tes otomatis (211 Pest, 22 Vitest, 22 E2E) yang lulus."
);

// 18 — Saran
const s18 = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Penutup" });
heading(s18, "Saran pengembangan");
const suggestions = [
  ["Aktifkan CI & reviewer", "Aktifkan integrasi berkelanjutan dan reviewer di seluruh repositori Gitea agar gate review bekerja penuh."],
  ["Monitoring & backup produksi", "Laravel Pulse sudah aktif; lengkapi error tracker, uptime check, serta backup basis data dan unggahan secara terjadwal."],
  ["Laporan & ekspor data", "Tambahkan laporan produktivitas dan ekspor data untuk ringkasan berkala pimpinan."],
  ["Status board yang dapat diatur", "Izinkan tim menyesuaikan alur status tanpa perubahan kode agar lebih luwes."],
];
suggestions.forEach(([title, desc], i) => {
  const x = 0.65 + (i % 2) * 6.18;
  const y = 1.6 + Math.floor(i / 2) * 2.0;
  card(s18, { x, y, w: 5.85, h: 1.78, fill: i % 2 ? "FBF4D9" : C.tint, line: i % 2 ? "EADFAF" : C.hairline, objectName: `Saran ${i + 1}` });
  bodyText(s18, title, { x: x + 0.32, y: y + 0.3, w: 5.2, h: 0.45, fontFace: HEAD, fontSize: 19, bold: true, color: C.blue });
  bodyText(s18, desc, { x: x + 0.32, y: y + 0.88, w: 5.2, h: 0.75, fontSize: 13.5, color: C.ink });
});
bodyText(s18, "Prioritas utama: mengaktifkan CI dan reviewer di seluruh repositori agar gate review bekerja penuh.", {
  x: 0.65,
  y: 5.75,
  w: 12.03,
  h: 0.4,
  fontSize: 12,
  italic: true,
  color: C.slate,
});
notes(
  s18,
  "Untuk pengembangan berikutnya: aktivasi CI dan reviewer di semua repositori agar gate review berjalan penuh, penyempurnaan monitoring produksi (Laravel Pulse sudah aktif; tinggal error tracker dan uptime check) beserta backup terjadwal, laporan produktivitas dan ekspor data, serta pengaturan status board agar tim lain dapat menyesuaikan alur kerja."
);

// 19 — Demo gate review: overview 6 skenario
const s19 = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Penutup" });
heading(s19, "Demo gate review: enam skenario");
bodyText(s19, "Tiga status CI di Gitea dikombinasikan dengan dua hasil vote assignee di Sprintly. Rincian tiap skenario ada di slide berikutnya.", { x: 0.65, y: 1.3, w: 12.03, h: 0.42, fontSize: 12.5, color: C.slate });

const matrixCols = [
  { x: 3.9, w: 4.35, label: "Semua assignee Setuju" },
  { x: 8.35, w: 4.35, label: "Ada assignee Tidak setuju" },
];
matrixCols.forEach((col) => {
  card(s19, { x: col.x, y: 1.95, w: col.w, h: 0.52, fill: C.soft, line: C.hairline, objectName: `Header ${col.label}` });
  bodyText(s19, col.label, { x: col.x + 0.2, y: 2.03, w: col.w - 0.4, h: 0.36, fontSize: 12, bold: true, color: C.ink, align: "center" });
});

const matrixRows = [
  { label: "CI sukses", dot: C.green, cells: [["Done otomatis*", C.green], ["In Progress", C.red]] },
  { label: "CI gagal", dot: C.red, cells: [["In Progress", C.red], ["In Progress", C.red]] },
  { label: "Tanpa CI", dot: C.slate, cells: [["Done manual", C.accent], ["In Progress", C.red]] },
];
matrixRows.forEach((row, i) => {
  const y = 2.6 + i * 1.08;
  card(s19, { x: 0.65, y, w: 3.05, h: 0.9, fill: C.tint, line: C.hairline, objectName: `Baris ${row.label}` });
  s19.addShape(S.ellipse, { x: 0.87, y: y + 0.37, w: 0.15, h: 0.15, fill: { color: row.dot }, line: { color: row.dot, size: 0 }, objectName: `Dot ${row.label}` });
  bodyText(s19, row.label, { x: 1.12, y: y + 0.26, w: 2.4, h: 0.4, fontSize: 14, bold: true, color: C.ink });
  matrixCols.forEach((col, j) => {
    const [text, color] = row.cells[j];
    card(s19, { x: col.x, y, w: col.w, h: 0.9, fill: C.white, line: C.hairline, objectName: `Sel ${row.label} ${j}` });
    bodyText(s19, text, { x: col.x + 0.2, y: y + 0.27, w: col.w - 0.4, h: 0.4, fontSize: 15, bold: true, color, align: "center" });
  });
});
card(s19, { x: 0.65, y: 5.95, w: 12.03, h: 0.9, fill: C.soft, line: C.hairline, objectName: "Catatan demo" });
bodyText(s19, "*Done otomatis hanya bila check CI sukses dan reviewer PR APPROVED; bila belum, persetujuan assignee membuka tombol Selesaikan (Done). Owner/Admin dapat Paksa ke Done dengan alasan ≥5 karakter.", { x: 0.9, y: 6.05, w: 11.53, h: 0.7, fontSize: 10.5, color: C.slate, valign: "middle" });
notes(
  s19,
  "Demo gate review memakai enam skenario: tiga status CI di Gitea (sukses, gagal, tanpa CI) dikombinasikan dengan dua hasil vote assignee (semua setuju, ada yang menolak). Gambar pada slide berikut merupakan ilustrasi antarmuka untuk memperjelas alur; angka dan status mengikuti perilaku gate yang diuji otomatis. Urutan demo: 1 → 2 → 3 → 4 → 5 → 6."
);

/* ------------------------------------------- 6 slide detail skenario demo */
const scenarioShot = (file) => path.join(FIG, file);

const scenarioSlide = ({ n, title, ci, vote, ciCap, voteCap, outcome, color, steps, note }) => {
  const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Penutup" });
  heading(s, `Skenario ${n} · ${title}`);

  s.addImage({
    path: scenarioShot(ci),
    x: 0.6,
    y: 1.38,
    w: 5.95,
    h: 2.789,
    sizing: { type: "contain", w: 5.95, h: 2.789 },
    altText: ciCap,
    objectName: `Screenshot Gitea skenario ${n}`,
  });
  s.addImage({
    path: scenarioShot(vote),
    x: 6.78,
    y: 1.38,
    w: 5.95,
    h: 2.789,
    sizing: { type: "contain", w: 5.95, h: 2.789 },
    altText: voteCap,
    objectName: `Screenshot Sprintly skenario ${n}`,
  });
  caption(s, ciCap, { x: 0.55, y: 4.19, w: 6.05 });
  caption(s, voteCap, { x: 6.72, y: 4.19, w: 6.05 });

  card(s, { x: 0.6, y: 4.55, w: 4.55, h: 2.15, fill: C.tint, line: C.hairline, objectName: `Hasil skenario ${n}` });
  bodyText(s, "HASIL", { x: 0.85, y: 4.7, w: 4.05, h: 0.28, fontSize: 10.5, bold: true, color: C.slate, charSpacing: 1.2 });
  bodyText(s, outcome, { x: 0.85, y: 5.02, w: 4.05, h: 1.5, fontSize: 19, bold: true, color, lineSpacingMultiple: 0.98 });

  card(s, { x: 5.35, y: 4.55, w: 7.33, h: 2.15, fill: C.soft, line: C.hairline, objectName: `Langkah skenario ${n}` });
  const runs = [];
  steps.forEach((step, i) => {
    runs.push({ text: `${i + 1}  `, options: { bold: true, color: C.accent } });
    runs.push({ text: step, options: { color: "3D4C60", breakLine: i < steps.length - 1 } });
  });
  bodyText(s, runs, { x: 5.6, y: 4.75, w: 6.85, h: 1.8, fontSize: 10.5, color: "3D4C60", lineSpacingMultiple: 1.1 });
  notes(s, note);
};

const scenarioData = [
  {
    n: 1,
    title: "CI sukses + semua assignee setuju",
    ci: "demo-gitea-ci-success.png",
    vote: "demo-sprintly-vote-approve.png",
    ciCap: "Gitea · check CI sukses + reviewer APPROVED",
    voteCap: "Sprintly · semua assignee Setuju",
    outcome: "Done otomatis (bila reviewer APPROVED)",
    color: C.green,
    steps: [
      "Card berada di Review / Testing dengan check CI success dan reviewer APPROVED.",
      "Kedua assignee klik Setuju.",
      "Buka detail card atau klik Cek ulang Gitea → card otomatis pindah ke Done.",
    ],
    note: "Skenario 1: CI sukses, reviewer APPROVED, semua assignee Setuju. Saat detail card dibuka (atau Cek ulang Gitea), gate memberi verdict passed sehingga card otomatis pindah ke Done.",
  },
  {
    n: 2,
    title: "CI sukses + ada assignee tidak setuju",
    ci: "demo-gitea-ci-success.png",
    vote: "demo-sprintly-vote-reject.png",
    ciCap: "Gitea · check CI sukses + reviewer APPROVED",
    voteCap: "Sprintly · satu assignee Tidak setuju",
    outcome: "Kembali ke In Progress",
    color: C.red,
    steps: [
      "Check CI success dan reviewer APPROVED.",
      "Satu assignee klik Tidak setuju.",
      "Card langsung kembali ke In Progress; seluruh vote direset.",
    ],
    note: "Skenario 2: CI sukses tetapi satu assignee menolak. Penolakan assignee mengalahkan hasil CI; card langsung kembali ke In Progress dan vote direset.",
  },
  {
    n: 3,
    title: "CI gagal + semua assignee setuju",
    ci: "demo-gitea-ci-failed.png",
    vote: "demo-sprintly-vote-approve.png",
    ciCap: "Gitea · test/phpunit gagal",
    voteCap: "Sprintly · semua assignee Setuju",
    outcome: "Tetap / kembali di In Progress",
    color: C.red,
    steps: [
      "Check test/phpunit gagal di Gitea.",
      "Kedua assignee tetap klik Setuju.",
      "Verdict failed menahan Done; card dikembalikan ke In Progress.",
    ],
    note: "Skenario 3: CI gagal meskipun semua assignee setuju. Kegagalan CI tetap menahan card; gate mengembalikan card ke In Progress. Persetujuan assignee tidak bisa menutupi CI yang gagal.",
  },
  {
    n: 4,
    title: "CI gagal + ada assignee tidak setuju",
    ci: "demo-gitea-ci-failed.png",
    vote: "demo-sprintly-vote-reject.png",
    ciCap: "Gitea · test/phpunit gagal",
    voteCap: "Sprintly · satu assignee Tidak setuju",
    outcome: "Kembali ke In Progress",
    color: C.red,
    steps: [
      "Check CI gagal di Gitea.",
      "Satu assignee klik Tidak setuju.",
      "Penolakan dan kegagalan CI sama-sama mengembalikan card ke In Progress.",
    ],
    note: "Skenario 4: CI gagal dan satu assignee menolak. Kedua sumber kegagalan sepakat mengembalikan card ke In Progress.",
  },
  {
    n: 5,
    title: "Tanpa CI + semua assignee setuju",
    ci: "demo-gitea-ci-none.png",
    vote: "demo-sprintly-vote-approve.png",
    ciCap: "Gitea · tanpa check CI",
    voteCap: "Sprintly · semua assignee Setuju",
    outcome: "Done manual",
    color: C.accent,
    steps: [
      "PR/issue tanpa check CI; verdict bukan passed.",
      "Semua assignee klik Setuju.",
      "Card tetap di Review / Testing → klik Selesaikan (Done).",
    ],
    note: "Skenario 5: tanpa check CI. Persetujuan seluruh assignee membuka tombol Selesaikan (Done) sehingga card dapat diselesaikan manual.",
  },
  {
    n: 6,
    title: "Tanpa CI + ada assignee tidak setuju",
    ci: "demo-gitea-ci-none.png",
    vote: "demo-sprintly-vote-reject.png",
    ciCap: "Gitea · tanpa check CI",
    voteCap: "Sprintly · satu assignee Tidak setuju",
    outcome: "Kembali ke In Progress (Done manual ditolak)",
    color: C.red,
    steps: [
      "Tanpa check CI.",
      "Satu assignee klik Tidak setuju.",
      "Card kembali ke In Progress; tombol Done manual ditolak (422).",
    ],
    note: "Skenario 6: tanpa CI dan satu assignee menolak. Card kembali ke In Progress dan percobaan Done manual ditolak dengan pesan 422.",
  },
];

scenarioData.forEach((data) => scenarioSlide(data));

// 20 — Closing
const s20 = pres.addSlide({ masterName: "CLOSING", sectionTitle: "Penutup" });
heading(s20, "Terima kasih");
s20.addText("Diskusi dan pertanyaan", { placeholder: "body" });
s20.addText(
  [
    { text: "Muhammad Daffa Teuku Filan Alfarizhi · NRP 3124510006", options: { fontSize: 13.5, bold: true, color: C.white, breakLine: true } },
    { text: "D3 Teknik Informatika (PJJ) — Politeknik Elektronika Negeri Surabaya", options: { fontSize: 11.5, color: C.mist } },
  ],
  { x: 0.75, y: 5.15, w: 9.5, h: 0.9, fontFace: BODY, margin: 0, valign: "top", isTextBox: true }
);
notes(
  s20,
  "Terima kasih atas perhatiannya. Saya membuka sesi diskusi dan pertanyaan."
);

/* -------------------------------------------------------------------- write */

const applyTheme = async (deckPath, theme) => {
  const zip = await JSZip.loadAsync(fs.readFileSync(deckPath));
  const part = zip.file("ppt/theme/theme1.xml");
  if (!part) {
    throw new Error("ppt/theme/theme1.xml tidak ditemukan pada deck.");
  }
  const slots = ["dk1", "lt1", "dk2", "lt2", "accent1", "accent2", "accent3", "accent4", "accent5", "accent6", "hlink", "folHlink"];
  const scheme =
    `<a:clrScheme name="${theme.name}">` +
    slots.map((key) => `<a:${key}><a:srgbClr val="${theme.colors[key].toUpperCase()}"/></a:${key}>`).join("") +
    `</a:clrScheme>`;
  let xml = await part.async("string");
  xml = xml
    .replace(/<a:clrScheme\b[\s\S]*?<\/a:clrScheme>/, () => scheme)
    .replace(/(<a:(?:theme|fontScheme)\b[^>]*?\bname=")[^"]*"/g, (_, head) => `${head}${theme.name}"`);
  zip.file("ppt/theme/theme1.xml", xml);
  const buffer = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
  fs.writeFileSync(deckPath, buffer);
  execFileSync("python3", [path.join(__dirname, "normalize-ooxml.py"), deckPath], { stdio: "inherit" });
};

(async () => {
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log(`written: ${OUT} (${Math.round(fs.statSync(OUT).size / 1024)} KB)`);
})();
