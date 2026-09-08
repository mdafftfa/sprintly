// src/utils/avatarStorage.js
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const env = require("../config/env");

const UPLOAD_DIR = path.join(__dirname, "..", "..", "uploads", "avatars");
const URL_MARKER = "/uploads/avatars/";

function ensureUploadDir() {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

function extFromMime(mimetype) {
  return (
    {
      "image/jpeg": ".jpg",
      "image/png": ".png",
      "image/webp": ".webp",
    }[mimetype] || ".jpg"
  );
}

/**
 * Simpan buffer avatar (hasil crop dari frontend) ke disk.
 * Return { filename, url } — url sudah absolut, siap dipakai langsung di <img src>.
 */
function saveAvatarBuffer(userId, buffer, mimetype) {
  ensureUploadDir();
  const filename = `${userId}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}${extFromMime(mimetype)}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), buffer);
  return {
    filename,
    url: `${env.backendUrl.replace(/\/+$/, "")}${URL_MARKER}${filename}`,
  };
}

/**
 * Hapus file avatar lama dari disk (best-effort). Kalau avatarUrl bukan file
 * lokal kita (mis. link eksternal atau kosong), tidak melakukan apa-apa.
 */
function deleteAvatarByUrl(avatarUrl) {
  if (!avatarUrl) return;
  const idx = avatarUrl.indexOf(URL_MARKER);
  if (idx === -1) return;
  const filename = avatarUrl.slice(idx + URL_MARKER.length);
  if (!filename) return;
  fs.unlink(path.join(UPLOAD_DIR, filename), () => {
    // Abaikan error (file mungkin sudah tidak ada) — ini best-effort cleanup.
  });
}

module.exports = { saveAvatarBuffer, deleteAvatarByUrl, UPLOAD_DIR };
