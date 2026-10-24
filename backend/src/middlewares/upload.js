// src/middlewares/upload.js
const multer = require("multer");
const ApiError = require("../utils/apiError");

const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"];
// File yang dikirim ke sini sudah di-crop & di-encode ulang jadi JPEG di frontend
// (lihat cropImage.js), jadi ukurannya harusnya sudah kecil. 3MB cukup lega.
const MAX_SIZE = 3 * 1024 * 1024;

const storage = multer.memoryStorage();

function fileFilter(req, file, cb) {
  if (!ALLOWED_MIME.includes(file.mimetype)) {
    return cb(ApiError.badRequest("Format file harus JPG, PNG, atau WebP"));
  }
  cb(null, true);
}

const upload = multer({
  storage,
  limits: { fileSize: MAX_SIZE },
  fileFilter,
});

module.exports = { upload };
