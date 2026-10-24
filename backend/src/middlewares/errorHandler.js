// src/middlewares/errorHandler.js
const ApiError = require("../utils/apiError");

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      error: err.message,
      details: err.details,
    });
  }

  // Multer errors (file terlalu besar, dll.)
  if (err.name === "MulterError") {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Ukuran file terlalu besar (maksimal 3MB)"
        : err.message;
    return res.status(400).json({ error: message });
  }

  // Prisma errors
  if (err.code === "P2002") {
    return res.status(409).json({ error: "Resource already exists" });
  }
  if (err.code === "P2025") {
    return res.status(404).json({ error: "Resource not found" });
  }

  // Log lengkap (termasuk stack) hanya di server; client cukup dapat pesan
  // umum + request id supaya tidak ada detail internal yang bocor.
  const requestId = req.id || "-";
  console.error(
    `[error] request=${requestId} ${req.method} ${req.originalUrl || req.url}`,
    err,
  );

  return res.status(500).json({
    error: "Internal server error",
    requestId,
  });
}

function notFoundHandler(req, res) {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
}

module.exports = { errorHandler, notFoundHandler };
