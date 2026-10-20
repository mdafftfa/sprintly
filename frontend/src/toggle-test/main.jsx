// src/toggle-test/main.jsx
// Harness uji manual untuk board (feed atas, toggle selesai per card, progress
// bar kolom). Menjalankan BoardPage ASLI dengan modul API dimock. Hasil tiap
// skenario ditulis ke DOM sebagai elemen <div class="result">.
import React from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "../contexts/AuthContext";
import { ConfirmProvider } from "../contexts/ConfirmContext";
import BoardPage from "../pages/BoardPage";
import "../index.css";

// ---- Mock modul api (axios instance) ------------------------------------
window.__patchCalls = [];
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
            isDone: false,
            _count: { comments: 2, giteaLinks: 0 },
            assignees: [],
            labels: [],
          },
          {
            id: "card-2",
            listId: "list-1",
            title: "Card kedua",
            priority: "high",
            isDone: false,
            _count: { comments: 0, giteaLinks: 1 },
            assignees: [],
            labels: [],
          },
        ],
      },
      {
        id: "list-2",
        title: "Done",
        cards: [],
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
  };

  // Patch instance axios SETELAH modul dimuat — BoardPage baru dirender
  // setelah flag ini true, jadi semua komponen memakai mock yang sudah aktif.
  import("../services/api").then((mod) => {
    const api = mod.default;
    api.get = async (url) => {
      const key = `GET ${url}`;
      if (responses[key]) return { data: responses[key] };
      if (url.startsWith("/cards/")) return { data: { card: {} } };
      throw new Error(`Unhandled GET ${url}`);
    };
    api.post = async (url) => ({ data: { ok: true } });
    api.patch = async (url, body) => {
      window.__patchCalls.push({ url, body });
      return { data: { ok: true } };
    };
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

function feedPanelVisible() {
  // Panel feed: wadah dengan max-h-40 di dalam section feed
  return !!document.querySelector("div.max-h-40");
}

function progressBar(listTitle) {
  return document.querySelector(`[role="progressbar"][aria-label="Progres ${listTitle}"]`);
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
  }

  // 4. Progress awal: Backlog 0/2, Done 0/0 tanpa NaN
  const backlogBar = progressBar("Backlog");
  const doneBar = progressBar("Done");
  log(
    "Progress awal Backlog 0/2",
    backlogBar?.getAttribute("aria-valuenow") === "0" &&
      backlogBar?.getAttribute("aria-valuemax") === "2",
  );
  log(
    "Progress kolom kosong tidak NaN (0/0)",
    doneBar?.getAttribute("aria-valuenow") === "0" &&
      doneBar?.getAttribute("aria-valuemax") === "0" &&
      doneBar?.firstElementChild?.style.width === "0%",
    doneBar?.firstElementChild?.style.width,
  );

  // 5. Toggle selesai card pertama
  const cardTitle = Array.from(document.querySelectorAll("p")).find(
    (p) => p.textContent.trim() === "Card pertama",
  );
  const checkbox = cardTitle
    ?.closest("div.flex.items-start")
    ?.querySelector("button[role='checkbox']");
  if (!checkbox) {
    log("Checkbox card menandai selesai", false, "checkbox tidak ditemukan");
    log("Progress ikut berubah setelah toggle", false);
  } else {
    checkbox.click();
    await new Promise((r) => setTimeout(r, 200));
    log(
      "Checkbox card menandai selesai",
      checkbox.getAttribute("aria-checked") === "true" &&
        cardTitle.className.includes("line-through"),
    );
    log(
      "Progress Backlog jadi 1/2 setelah toggle",
      progressBar("Backlog")?.getAttribute("aria-valuenow") === "1" &&
        progressBar("Backlog")?.firstElementChild?.style.width === "50%",
    );
    log(
      "PATCH card mengirim isDone=true",
      window.__patchCalls.some(
        (call) => call.url === "/cards/card-1" && call.body.isDone === true,
      ),
      JSON.stringify(window.__patchCalls),
    );

    // 6. Toggle balik -> belum selesai, progress kembali 0/2
    checkbox.click();
    await new Promise((r) => setTimeout(r, 200));
    log(
      "Toggle balik mengembalikan progress 0/2",
      checkbox.getAttribute("aria-checked") === "false" &&
        progressBar("Backlog")?.getAttribute("aria-valuenow") === "0",
    );
  }

  // 7. Checkbox tidak membuka modal card
  log(
    "Checkbox tidak membuka modal card",
    !document.body.textContent.includes("Belum ada assignee."),
  );

  // 8. Cek responsif: halaman tidak overflow horizontal, lebar kolom wajar
  const overflow =
    document.documentElement.scrollWidth - document.documentElement.clientWidth;
  log(
    `Tidak ada overflow horizontal pada ${window.innerWidth}px`,
    overflow <= 0,
    `${overflow}px`,
  );
  const backlogHeader = Array.from(document.querySelectorAll("h3")).find(
    (h) => h.textContent === "Backlog",
  );
  const columnWidth = Math.round(
    backlogHeader?.parentElement?.parentElement?.getBoundingClientRect()
      .width || 0,
  );
  log(
    `Lebar kolom wajar pada ${window.innerWidth}px`,
    columnWidth >= 280 && columnWidth <= 340,
    `${columnWidth}px`,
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
