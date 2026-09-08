// src/routes/authRoutes.js
const express = require("express");
const ctrl = require("../controllers/authController");
const { authenticate } = require("../middlewares/auth");
const { upload } = require("../middlewares/upload");
const {
  registerSchema,
  loginSchema,
  giteaSchema,
} = require("../validators/auth");
const { validate } = require("../middlewares/validate");

const router = express.Router();

router.post("/register", registerSchema, validate, ctrl.register);
router.post("/login", loginSchema, validate, ctrl.login);
router.get("/me", authenticate, ctrl.me);
router.patch("/gitea", authenticate, giteaSchema, validate, ctrl.updateGitea);
router.delete("/gitea", authenticate, ctrl.disconnectGitea);
router.post(
  "/avatar",
  authenticate,
  upload.single("avatar"),
  ctrl.uploadAvatar,
);
router.delete("/avatar", authenticate, ctrl.removeAvatar);

module.exports = router;
