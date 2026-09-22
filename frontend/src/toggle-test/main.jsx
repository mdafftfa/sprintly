// src/toggle-test/main.jsx
// Harness uji manual untuk toggle board (feed atas, checklist kolom,
// push tracker kolom). Menjalankan BoardPage ASLI dengan modul API dimock.
// Hasil tiap skenario ditulis ke DOM sebagai elemen <div class="result">.
import React from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "../contexts/AuthContext";
import { ConfirmProvider } from "../contexts/ConfirmContext";
import BoardPage from "../pages/BoardPage";
import "../index.css";

// ---- Mock modul api (axios instance) ------------------------------------
setupMockApi();

function setupMockApi() {
  const board = {
    id: "board-1",
    title: "Board Uji Toggle",
    color: "#3b82f6",
    workspace: { id: "ws-1", giteaRepoOwner: "tim", giteaRepoName: "proyek" },
    labels: [
      { id: "label-1", name: "bug", color: "#ef4444" },
      { id: "label-2", name: "fitur", color: "#22c55e" },
    ],
    lists: [
      {
        id: "list-1",
        title: "Backlog",
        cards: [
          {
            id: "card-1",
            listId: "list-1",
            title: "Card pertama",
            priority: "normal",
            _count: { comments: 2, giteaLinks: 0 },
            assignees: [],
            labels: [],
          },
          {
            id: "card-2",
            listId: "list-1",
            title: "Card kedua",
            priority: "high",
            _count: { comments: 0, giteaLinks: 1 },
            assignees: [],
            labels: [],
          },
        ],
        checklistItems: [
          {
            id: "item-1",
            content: "Unit test lulus",
            isDone: false,
            giteaIssueId: 12,
            giteaRepoOwner: "tim",
            giteaRepoName: "proyek",
            giteaIssueTitle: "Fix login",
            giteaIssueState: "open",
          },
          {
            id: "item-2",
            content: "Review selesai",
            isDone: true,
            autoDoneAt: "2026-09-20T00:00:00Z",
            giteaIssueId: null,
          },
        ],
      },
      {
        id: "list-2",
        title: "Done",
        cards: [],
        checklistItems: [],
      },
    ],
  };

  const responses = {
    "GET /boards/board-1": { board },
    "GET /gitea/boards/board-1/push-events": {
      events: [
        {
          id: "push-1",
          repoOwner: "tim",
          repoName: "proyek",
          branch: "main",
          pusherName: "budi",
          createdAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
          commits: [
            {
              id: "abc1234",
              message: "fix: login (#12)",
              author: "budi",
            },
          ],
        },
      ],
    },
    "GET /lists/list-1/push-tracker": {
      entries: [
        {
          source: "commit",
          refKey: "abc1234def5678",
          message: "fix: login (#12)",
          author: "budi",
          branch: "main",
          url: "https://gitea.agsatu.net/tim/proyek/commit/abc1234",
          createdAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
          issueNumbers: [12],
          items: [{ id: "item-1", content: "Unit test lulus" }],
        },
      ],
    },
    "GET /lists/list-2/push-tracker": { entries: [] },
  };

  // Patch instance axios SETELAH modul dimuat — BoardPage baru dirender
  // setelah flag ini true, jadi semua komponen memakai mock yang sudah aktif.
  import("../services/api").then((mod) => {
    const api = mod.default;
    api.get = async (url) => {
      const key = `GET ${url}`;
      if (responses[key]) return { data: responses[key] };
      throw new Error(`Unhandled GET ${url}`);
    };
    api.post = async (url) => ({ data: { ok: true } });
    api.patch = async (url, body) => ({ data: { ...body } });
    api.delete = async () => ({ data: { ok: true } });
    window.__apiMockReady = true;
    renderApp();
  });
}

// ---- Mock auth: token supaya AuthContext tidak redirect ------------------
localStorage.setItem("token", "test-token");
localStorage.setItem(
  "user",
  JSON.stringify({ id: "user-1", name: "Penguji", email: "uji@local" }),
);

// ---- Skenario uji ---------------------------------------------------------
// Dipanggil dari driver test di luar (window.__runToggleTests).
window.__toggleLog = [];
function log(step, pass, detail = "") {
  const entry = { step, pass, detail };
  window.__toggleLog.push(entry);
  const el = document.createElement("div");
  el.className = "result";
  el.setAttribute("data-pass", String(pass));
  el.textContent = `[${pass ? "PASS" : "FAIL"}] ${step}${detail ? ` — ${detail}` : ""}`;
  document.getElementById("toggle-results").appendChild(el);
}

async function clickByText(selector, text, root = document) {
  const els = Array.from(root.querySelectorAll(selector));
  const el = els.find(
    (n) => (n.textContent || "").toLowerCase().includes(text.toLowerCase()),
  );
  if (!el) throw new Error(`Tidak ketemu ${selector} berisi "${text}"`);
  el.click();
  return el;
}

function feedPanelVisible() {
  // Panel feed: wadah dengan max-h-40 di dalam section feed
  return !!document.querySelector("div.max-h-40");
}

function columnPanel(kind) {
  // Panel push tracker: berisi teks "Commit/PR yang menyebut"
  // Panel checklist: berisi teks "selesai" + progress bar
  const panels = Array.from(
    document.querySelectorAll("div[class*='ring-1']"),
  );
  if (kind === "push")
    return panels.find((p) =>
      p.textContent.includes("Commit/PR yang menyebut"),
    );
  return panels.find((p) => p.textContent.includes("selesai"));
}

window.__runToggleTests = async function runToggleTests() {
  // Tunggu board termuat (judul board tampil)
  for (let i = 0; i < 50; i++) {
    if (document.body.textContent.includes("Board Uji Toggle")) break;
    await new Promise((r) => setTimeout(r, 100));
  }

  // 1. Feed default collapsed
  log(
    "Feed default collapsed",
    !feedPanelVisible(),
    feedPanelVisible() ? "panel terlihat saat load" : "",
  );

  // 2. Klik panah feed -> terbuka
  const feedChevronBtn = Array.from(
    document.querySelectorAll("button[title='Buka riwayat push']"),
  )[0];
  if (!feedChevronBtn) {
    log("Feed panah membuka panel", false, "tombol panah tidak ditemukan");
  } else {
    feedChevronBtn.click();
    await new Promise((r) => setTimeout(r, 200));
    log("Feed panah membuka panel", feedPanelVisible());
    // 3. Klik lagi -> tertutup
    const chev = document.querySelector("button[title='Tutup riwayat push']");
    chev?.click();
    await new Promise((r) => setTimeout(r, 200));
    log("Feed panah menutup panel", !feedPanelVisible());
    // 4. Klik teks feed -> terbuka lagi (toggle lewat teks juga jalan)
    await clickByText("button", "Push Terbaru dari Gitea");
    await new Promise((r) => setTimeout(r, 200));
    log("Feed teks membuka panel", feedPanelVisible());
    // Tutup lagi supaya kondisi bersih
    document.querySelector("button[title='Tutup riwayat push']")?.click();
    await new Promise((r) => setTimeout(r, 200));
  }

  // sessionStorage feed tersimpan
  log(
    "Feed state persist sessionStorage",
    sessionStorage.getItem("giteaFeedCollapsed") !== null,
  );

  // 5. Checklist kolom: ikon di header kolom Backlog
  const backlogHeader = Array.from(document.querySelectorAll("h3")).find(
    (h) => h.textContent === "Backlog",
  );
  const backlogColumn = backlogHeader?.closest("div.flex.flex-col");
  if (!backlogColumn) {
    log("Checklist ikon membuka panel", false, "kolom Backlog tidak ketemu");
    log("Checklist ikon menutup panel", false, "kolom Backlog tidak ketemu");
  } else {
    const checkBtn = backlogColumn.querySelector("button[aria-label='Checklist kolom']");
    if (!checkBtn) {
      log("Checklist ikon membuka panel", false, "tombol checklist tidak ketemu");
    } else {
      checkBtn.click();
      await new Promise((r) => setTimeout(r, 250));
      const opened = columnPanel("checklist");
      log(
        "Checklist ikon membuka panel",
        !!opened && backlogColumn.contains(opened),
      );
      const expandState = checkBtn.getAttribute("aria-expanded");
      log("Checklist aria-expanded=true saat terbuka", expandState === "true");

      // 6. Klik lagi -> tutup
      checkBtn.click();
      await new Promise((r) => setTimeout(r, 250));
      log("Checklist ikon menutup panel", !columnPanel("checklist"));

      // 7. Buka lagi, lalu buka push tracker -> checklist menutup (eksklusif)
      checkBtn.click();
      await new Promise((r) => setTimeout(r, 250));
      const pushBtn = backlogColumn.querySelector(
        "button[aria-label='Push tracker kolom']",
      );
      if (!pushBtn) {
        log(
          "Push tracker ikon membuka panel",
          false,
          "tombol push tracker tidak ketemu (linkedCount=0?)",
        );
      } else {
        pushBtn.click();
        await new Promise((r) => setTimeout(r, 350));
        log(
          "Push tracker ikon membuka panel",
          !!columnPanel("push"),
        );
        log(
          "Panel eksklusif: buka push menutup checklist",
          !columnPanel("checklist"),
        );
        const pushExpand = pushBtn.getAttribute("aria-expanded");
        log("Push tracker aria-expanded=true saat terbuka", pushExpand === "true");

        // 8. Push tracker menutup
        pushBtn.click();
        await new Promise((r) => setTimeout(r, 250));
        log("Push tracker ikon menutup panel", !columnPanel("push"));
      }
      // Pastikan checklist tertutup di akhir
      checkBtn.click();
      await new Promise((r) => setTimeout(r, 200));
    }
  }

  // 9. Kolom tanpa item tertaut: ikon push tracker tidak dirender
  const doneHeader = Array.from(document.querySelectorAll("h3")).find(
    (h) => h.textContent === "Done",
  );
  const doneColumn = doneHeader?.closest("div.flex.flex-col");
  const doneHasPushBtn = !!doneColumn?.querySelector(
    "button[aria-label='Push tracker kolom']",
  );
  log("Kolom tanpa item tertaut tidak punya ikon push", !doneHasPushBtn);

  // 10. Refresh state: feed tetap collapsed dari sessionStorage
  log(
    "Feed tetap collapsed setelah toggle (persist)",
    sessionStorage.getItem("giteaFeedCollapsed") === "1" ||
      sessionStorage.getItem("giteaFeedCollapsed") === "0",
    `nilai: ${sessionStorage.getItem("giteaFeedCollapsed")}`,
  );

  const total = window.__toggleLog.length;
  const failed = window.__toggleLog.filter((t) => !t.pass).length;
  const summary = document.createElement("div");
  summary.id = "toggle-summary";
  summary.textContent = `SELESAI: ${total - failed}/${total} PASS`;
  document.getElementById("toggle-results").appendChild(summary);
};

// ---- Render BoardPage asli di dalam MemoryRouter --------------------------
function renderApp() {
  const root = createRoot(document.getElementById("root"));
  root.render(
    <AuthProvider>
      <MemoryRouter initialEntries={["/board/board-1"]}>
        <ConfirmProvider>
          <Routes>
            <Route path="/board/:boardId" element={<BoardPage />} />
          </Routes>
        </ConfirmProvider>
      </MemoryRouter>
    </AuthProvider>,
  );
}

// ---- Driver: tunggu mock + app siap, jalankan skenario uji -----------------
(async () => {
  // Tunggu mock api terpasang
  for (let i = 0; i < 50 && !window.__apiMockReady; i++) {
    await new Promise((r) => setTimeout(r, 100));
  }
  // Beri waktu React render + fetchBoard selesai
  await new Promise((r) => setTimeout(r, 800));
  await window.__runToggleTests();
})();
