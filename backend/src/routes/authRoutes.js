// src/routes/authRoutes.js
const express = require("express");
const ctrl = require("../controllers/authController");
const { authenticate } = require("../middlewares/auth");
const { upload } = require("../middlewares/upload");
const { createRateLimiter } = require("../middlewares/rateLimit");
const {
  registerSchema,
  loginSchema,
  giteaSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} = require("../validators/auth");
const { validate } = require("../middlewares/validate");

const router = express.Router();

// Rate limit endpoint yang rawan brute-force / abuse
const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Terlalu banyak percobaan login. Coba lagi dalam 15 menit.",
});
const registerLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: "Terlalu banyak percobaan registrasi. Coba lagi nanti.",
});
const passwordResetLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: "Terlalu banyak percobaan reset password. Coba lagi nanti.",
});
const oauthLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 20,
  message: "Terlalu banyak percobaan login Gitea. Coba lagi nanti.",
});

router.post(
  "/register",
  registerLimiter,
  registerSchema,
  validate,
  ctrl.register,
);
router.post("/login", loginLimiter, loginSchema, validate, ctrl.login);
router.get("/me", authenticate, ctrl.me);
router.patch("/gitea", authenticate, giteaSchema, validate, ctrl.updateGitea);
router.delete("/gitea", authenticate, ctrl.disconnectGitea);
// Ringkasan dampak sebelum akun Gitea diputuskan. Didaftarkan sebelum
// "/gitea/authorize" supaya path-nya tidak ketiban handler OAuth.
router.get("/gitea/impact", authenticate, ctrl.giteaImpact);
router.post(
  "/avatar",
  authenticate,
  upload.single("avatar"),
  ctrl.uploadAvatar,
);
router.delete("/avatar", authenticate, ctrl.removeAvatar);

// Forgot / reset password
router.post(
  "/forgot-password",
  passwordResetLimiter,
  forgotPasswordSchema,
  validate,
  ctrl.forgotPassword,
);
router.post(
  "/reset-password",
  passwordResetLimiter,
  resetPasswordSchema,
  validate,
  ctrl.resetPassword,
);

// Login/Register via Gitea OAuth — publik, belum ada token di titik ini
router.get("/gitea/authorize", oauthLimiter, ctrl.giteaAuthorize);
router.get("/gitea/callback", ctrl.giteaCallback);

module.exports = router;
