// src/controllers/authController.js
const authService = require("../services/authService");
const giteaOAuthService = require("../services/giteaOAuthService");
const impactService = require("../services/impactService");
const { signToken } = require("../utils/jwt");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/apiError");
const {
  saveAvatarBuffer,
  deleteAvatarByUrl,
} = require("../utils/avatarStorage");
const env = require("../config/env");

exports.register = asyncHandler(async (req, res) => {
  const user = await authService.register(req.body);
  const token = signToken(user);
  res.status(201).json({ user, token });
});

exports.login = asyncHandler(async (req, res) => {
  const user = await authService.login(req.body);
  const token = signToken(user);
  res.json({ user, token });
});

exports.me = asyncHandler(async (req, res) => {
  res.json({ user: req.user });
});

exports.updateGitea = asyncHandler(async (req, res) => {
  const { pat, username } = req.body;
  const user = await authService.updateGiteaPat(req.user.id, pat, username);
  res.json({ user });
});

exports.disconnectGitea = asyncHandler(async (req, res) => {
  const user = await authService.removeGiteaPat(req.user.id);
  res.json({ user });
});

// Angka dampak buat peringatan sebelum akun Gitea diputuskan — berapa tautan
// issue & item checklist yang masih tersimpan di workspace yang dia ikuti.
exports.giteaImpact = asyncHandler(async (req, res) => {
  const impact = await impactService.forUserGitea(req.user.id);
  res.json({ impact });
});

exports.uploadAvatar = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw ApiError.badRequest("File foto profil wajib diunggah");
  }

  const oldAvatarUrl = req.user.avatarUrl;
  const { url } = saveAvatarBuffer(
    req.user.id,
    req.file.buffer,
    req.file.mimetype,
  );
  const user = await authService.updateAvatar(req.user.id, url);
  deleteAvatarByUrl(oldAvatarUrl);

  res.json({ user });
});

exports.removeAvatar = asyncHandler(async (req, res) => {
  const oldAvatarUrl = req.user.avatarUrl;
  const user = await authService.updateAvatar(req.user.id, null);
  deleteAvatarByUrl(oldAvatarUrl);

  res.json({ user });
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  await authService.requestPasswordReset(req.body.email);
  // Pesan generik selalu sama, terlepas email-nya kedaftar atau tidak
  res.json({
    message:
      "Kalau email tersebut terdaftar, link reset password sudah dikirim.",
  });
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  await authService.resetPassword(token, password);
  res.json({ message: "Password berhasil diubah, silakan login." });
});

// --- Login/Register via Gitea OAuth ---

exports.giteaAuthorize = asyncHandler(async (req, res) => {
  const url = giteaOAuthService.buildAuthorizeUrl();
  res.redirect(url);
});

exports.giteaCallback = asyncHandler(async (req, res) => {
  const { code, state, error: oauthError } = req.query;
  const frontendUrl = env.frontendUrl.replace(/\/+$/, "");

  if (oauthError) {
    return res.redirect(
      `${frontendUrl}/auth/gitea/callback?error=${encodeURIComponent(oauthError)}`,
    );
  }
  if (!code || !state) {
    return res.redirect(
      `${frontendUrl}/auth/gitea/callback?error=missing_code`,
    );
  }

  try {
    const user = await giteaOAuthService.loginOrRegisterViaGitea(code, state);
    // Token Gitea (PAT & OAuth) tidak boleh masuk JWT/URL callback.
    const {
      passwordHash,
      giteaPat,
      giteaOAuthAccessToken,
      giteaOAuthRefreshToken,
      giteaOAuthExpiresAt,
      ...safeUser
    } = user;
    const token = signToken(safeUser);
    res.redirect(
      `${frontendUrl}/auth/gitea/callback?token=${encodeURIComponent(token)}`,
    );
  } catch (err) {
    console.error("[gitea-oauth] callback error:", err.message);
    res.redirect(
      `${frontendUrl}/auth/gitea/callback?error=${encodeURIComponent(err.message || "oauth_failed")}`,
    );
  }
});
