/**
 * Render illustrative screenshots for the gate-review demo slides.
 *
 * Usage: node docs/kp/make-demo-shots.cjs
 * Output: docs/kp/figures/demo-*.png (1280 x 600)
 *
 * These are clean UI illustrations (not captures from a live Gitea server)
 * meant to make the demo scenarios legible on a projector.
 */
const path = require("path");
const { chromium } = require("playwright");

const OUT = path.join(__dirname, "figures");

const C = {
  ink: "#132238",
  slate: "#64748b",
  hairline: "#dce6f0",
  bg: "#eef2f8",
  white: "#ffffff",
  green: "#1F9D6B",
  greenSoft: "#e7f6ef",
  red: "#C7443E",
  redSoft: "#fbeceb",
  blue: "#2E6DB4",
  blueSoft: "#e8f0fa",
  amber: "#B7791F",
  amberSoft: "#fdf3e2",
  chrome: "#0f172a",
};

const base = (title, url, body) => `<!doctype html>
<html><head><meta charset="utf-8" />
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    width: 1280px; height: 600px; background: ${C.bg};
    font-family: Arial, Helvetica, sans-serif; color: ${C.ink};
  }
  .wrap { width: 1280px; height: 600px; padding: 20px; }
  .window {
    width: 100%; height: 100%; background: ${C.white};
    border: 1px solid ${C.hairline}; border-radius: 16px; overflow: hidden;
    box-shadow: 0 20px 44px -30px rgba(19,34,56,.45);
    display: flex; flex-direction: column;
  }
  .chrome {
    height: 48px; background: ${C.chrome}; display: flex; align-items: center;
    gap: 14px; padding: 0 18px; color: #cbd5e1; flex: 0 0 auto;
  }
  .dots { display: flex; gap: 7px; }
  .dot { width: 10px; height: 10px; border-radius: 50%; }
  .brand { font-size: 21px; font-weight: 700; color: #ffffff; }
  .url {
    flex: 1; background: #1e293b; border-radius: 999px; padding: 7px 16px;
    font-size: 17px; color: #cbd5e1;
  }
  .content { flex: 1; padding: 22px 28px; display: flex; flex-direction: column; }
  .row { display: flex; align-items: center; }
  .grow { flex: 1; }
  .badge { font-size: 21px; font-weight: 700; border-radius: 999px; padding: 5px 14px; }
  .muted { color: ${C.slate}; }
  ${body.css || ""}
</style></head>
<body><div class="wrap"><div class="window">
  <div class="chrome">
    <div class="dots">
      <span class="dot" style="background:#ff5f57"></span>
      <span class="dot" style="background:#febc2e"></span>
      <span class="dot" style="background:#28c840"></span>
    </div>
    <div class="brand">${title}</div>
    <div class="url">${url}</div>
  </div>
  <div class="content">${body.html}</div>
</div></div></body></html>`;

const checkRow = (iconBg, icon, name, meta, badgeText, badgeFg, badgeBg) => `
  <div class="row check">
    <div class="icon" style="background:${iconBg}">${icon}</div>
    <div class="grow" style="margin-left:14px">
      <div class="name">${name}</div>
      <div class="meta muted">${meta}</div>
    </div>
    <div class="badge" style="color:${badgeFg};background:${badgeBg}">${badgeText}</div>
  </div>`;

const checksBaseCss = `
  .titleRow { display:flex; align-items:baseline; justify-content:space-between; margin-bottom: 4px; }
  .title { font-size: 36px; font-weight: 700; }
  .sub { font-size: 20px; }
  .checks { display:flex; flex-direction:column; gap:10px; margin-top: 6px; }
  .check { padding: 9px 14px; border:1px solid ${C.hairline}; border-radius: 12px; }
  .icon { width: 38px; height: 38px; border-radius: 50%; display:flex; align-items:center; justify-content:center;
          color:#fff; font-size:21px; font-weight:700; }
  .name { font-size: 27px; font-weight: 700; }
  .meta { font-size: 19px; margin-top: 1px; }
  .banner { margin-top:auto; border-radius: 12px; padding: 13px 18px; display:flex; align-items:center; gap:14px; }
  .banner .big { font-size: 26px; font-weight: 700; }
  .banner .small { font-size: 19px; }
  .empty { margin-top: 20px; border:1px dashed #cbd5e1; border-radius: 14px; padding: 30px; text-align:center; }
  .empty .big { font-size: 29px; font-weight: 700; }
  .empty .small { font-size: 19px; margin-top: 8px; }
`;

const giteaSuccess = base(
  "Gitea",
  "gitea.agsatu.net/agsatu/sprintly/pulls/42/checks",
  {
    css: checksBaseCss,
    html: `
      <div class="titleRow">
        <div class="title">Checks</div>
        <div class="sub muted">Pull request #42 · feat/workspace-filter</div>
      </div>
      <div class="checks">
        ${checkRow(C.green, "✓", "build", "build · push", "Success", C.green, C.greenSoft)}
        ${checkRow(C.green, "✓", "test", "phpunit · push", "Success", C.green, C.greenSoft)}
        ${checkRow(C.green, "✓", "review", "grezio approved", "Approved", C.green, C.greenSoft)}
      </div>
      <div class="banner" style="background:${C.greenSoft};border:1px solid #bfe6d5">
        <div class="icon" style="background:${C.green}">✓</div>
        <div>
          <div class="big" style="color:${C.green}">All checks have passed</div>
          <div class="small muted">2 checks sukses · 1 reviewer menyetujui</div>
        </div>
      </div>`,
  },
);

const giteaFailed = base(
  "Gitea",
  "gitea.agsatu.net/agsatu/sprintly/pulls/42/checks",
  {
    css: checksBaseCss,
    html: `
      <div class="titleRow">
        <div class="title">Checks</div>
        <div class="sub muted">Pull request #42 · feat/workspace-filter</div>
      </div>
      <div class="checks">
        ${checkRow(C.green, "✓", "build", "build · push", "Success", C.green, C.greenSoft)}
        ${checkRow(C.red, "✕", "test", "phpunit · push", "Failure", C.red, C.redSoft)}
        ${checkRow(C.green, "✓", "review", "grezio approved", "Approved", C.green, C.greenSoft)}
      </div>
      <div class="banner" style="background:${C.redSoft};border:1px solid #f3c9c6">
        <div class="icon" style="background:${C.red}">✕</div>
        <div>
          <div class="big" style="color:${C.red}">1 check failed</div>
          <div class="small muted">test / phpunit gagal — card dikembalikan ke In Progress</div>
        </div>
      </div>`,
  },
);

const giteaNone = base(
  "Gitea",
  "gitea.agsatu.net/agsatu/sprintly/pulls/42",
  {
    css: checksBaseCss,
    html: `
      <div class="titleRow">
        <div class="title">Checks</div>
        <div class="sub muted">Pull request #42 · feat/workspace-filter</div>
      </div>
      <div class="empty">
        <div class="big muted">No checks reported on this branch</div>
        <div class="small muted">PR / issue tanpa konfigurasi CI pada repositori</div>
      </div>
      <div class="banner" style="background:#f1f5f9;border:1px solid #e2e8f0">
        <div class="icon" style="background:#94a3b8">i</div>
        <div>
          <div class="big" style="color:#475569">Tanpa CI</div>
          <div class="small muted">Keputusan diambil dari persetujuan assignee</div>
        </div>
      </div>`,
  },
);

const sprintlyCss = `
  .titleRow { display:flex; align-items:center; justify-content:space-between; gap: 14px; }
  .cardTitle { font-size: 34px; font-weight: 700; }
  .chip { font-size: 19px; font-weight: 700; border-radius: 999px; padding: 5px 13px; }
  .panel { margin-top: 12px; border:1px solid ${C.hairline}; border-radius: 14px; padding: 16px 18px; }
  .panelTitle { font-size: 29px; font-weight: 700; }
  .panelSub { font-size: 19px; margin-top: 2px; }
  .voters { margin-top: 12px; display:flex; flex-direction:column; gap: 9px; }
  .voter { display:flex; align-items:center; padding: 9px 13px; border:1px solid ${C.hairline}; border-radius: 12px; }
  .avatar { width: 46px; height: 46px; border-radius: 50%; display:flex; align-items:center; justify-content:center;
            font-size: 20px; font-weight: 700; color:#fff; }
  .vname { font-size: 26px; font-weight: 700; }
  .vmeta { font-size: 18px; margin-top: 1px; }
  .summary { margin-top: 12px; border-radius: 12px; padding: 12px 16px; display:flex; align-items:center; gap: 12px; }
  .summary .big { font-size: 24px; font-weight: 700; }
  .summary .small { font-size: 18px; }
  .btn { font-size: 21px; font-weight: 700; color:#fff; border-radius: 10px; padding: 9px 18px; }
  .sicon { width: 38px; height: 38px; border-radius: 50%; display:flex; align-items:center; justify-content:center;
           color:#fff; font-size:21px; font-weight:700; }
`;

const sprintlyApprove = base(
  "Sprintly",
  "sprintly.agsatu.net/card/cmy2mshba0001a8634c3eb94e",
  {
    css: sprintlyCss,
    html: `
      <div class="titleRow">
        <div class="cardTitle">Implementasi filter workspace</div>
        <div class="chip" style="background:${C.blueSoft};color:${C.blue}">Review / Testing</div>
      </div>
      <div class="panel">
        <div class="panelTitle">Persetujuan Assignee</div>
        <div class="panelSub muted">Setiap assignee memberi vote Setuju / Tidak setuju.</div>
        <div class="voters">
          <div class="voter">
            <div class="avatar" style="background:#7A4FBF">DT</div>
            <div class="grow" style="margin-left:12px">
              <div class="vname">Daffa T. <span class="chip" style="font-size:16px;background:#f1f5f9;color:#475569">Pembuat</span></div>
              <div class="vmeta muted">Vote: Setuju</div>
            </div>
            <div class="chip" style="background:${C.greenSoft};color:${C.green}">✓ Setuju</div>
          </div>
          <div class="voter">
            <div class="avatar" style="background:#2E6DB4">RP</div>
            <div class="grow" style="margin-left:12px">
              <div class="vname">Raka P.</div>
              <div class="vmeta muted">Vote: Setuju</div>
            </div>
            <div class="chip" style="background:${C.greenSoft};color:${C.green}">✓ Setuju</div>
          </div>
        </div>
        <div class="summary" style="background:${C.greenSoft};border:1px solid #bfe6d5">
          <div class="sicon" style="background:${C.green}">✓</div>
          <div class="grow">
            <div class="big" style="color:${C.green}">2 dari 2 assignee setuju</div>
            <div class="small muted">Persetujuan lengkap — siap ke Done</div>
          </div>
          <div class="btn" style="background:${C.blue}">Selesaikan (Done)</div>
        </div>
      </div>`,
  },
);

const sprintlyReject = base(
  "Sprintly",
  "sprintly.agsatu.net/card/cmy2mshba0001a8634c3eb94e",
  {
    css: sprintlyCss,
    html: `
      <div class="titleRow">
        <div class="cardTitle">Implementasi filter workspace</div>
        <div class="chip" style="background:${C.redSoft};color:${C.red}">In Progress</div>
      </div>
      <div class="panel">
        <div class="panelTitle">Persetujuan Assignee</div>
        <div class="panelSub muted">Satu penolakan mengembalikan card ke In Progress.</div>
        <div class="voters">
          <div class="voter">
            <div class="avatar" style="background:#7A4FBF">DT</div>
            <div class="grow" style="margin-left:12px">
              <div class="vname">Daffa T. <span class="chip" style="font-size:16px;background:#f1f5f9;color:#475569">Pembuat</span></div>
              <div class="vmeta muted">Vote: Setuju</div>
            </div>
            <div class="chip" style="background:${C.greenSoft};color:${C.green}">✓ Setuju</div>
          </div>
          <div class="voter">
            <div class="avatar" style="background:#2E6DB4">RP</div>
            <div class="grow" style="margin-left:12px">
              <div class="vname">Raka P.</div>
              <div class="vmeta muted">Vote: Tidak setuju — perlu perbaikan</div>
            </div>
            <div class="chip" style="background:${C.redSoft};color:${C.red}">✕ Tidak setuju</div>
          </div>
        </div>
        <div class="summary" style="background:${C.redSoft};border:1px solid #f3c9c6">
          <div class="sicon" style="background:${C.red}">✕</div>
          <div class="grow">
            <div class="big" style="color:${C.red}">1 assignee menolak</div>
            <div class="small muted">Card kembali ke In Progress · vote direset</div>
          </div>
        </div>
      </div>`,
  },
);

const shots = [
  ["demo-gitea-ci-success.png", giteaSuccess],
  ["demo-gitea-ci-failed.png", giteaFailed],
  ["demo-gitea-ci-none.png", giteaNone],
  ["demo-sprintly-vote-approve.png", sprintlyApprove],
  ["demo-sprintly-vote-reject.png", sprintlyReject],
];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 600 }, deviceScaleFactor: 2 });
  for (const [name, html] of shots) {
    await page.setContent(html, { waitUntil: "load" });
    await page.screenshot({ path: path.join(OUT, name), clip: { x: 0, y: 0, width: 1280, height: 600 } });
    console.log("wrote", name);
  }
  await browser.close();
})();
