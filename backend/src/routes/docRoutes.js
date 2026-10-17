// src/routes/docRoutes.js
const express = require("express");
const ctrl = require("../controllers/docController");
const { authenticate } = require("../middlewares/auth");
const { validate } = require("../middlewares/validate");
const { createSchema, updateSchema } = require("../validators/doc");

const router = express.Router();

// Router ini di-mount di /api, jadi authenticate dipasang per-route (bukan
// di level router) supaya path /api/* yang tidak dikenal tetap jatuh ke 404.
router.get("/workspaces/:workspaceId/docs", authenticate, ctrl.listTree);
router.get("/workspaces/:workspaceId/docs/search", authenticate, ctrl.search);
router.post(
  "/workspaces/:workspaceId/docs",
  authenticate,
  createSchema,
  validate,
  ctrl.create,
);

router.get("/docs/:id", authenticate, ctrl.get);
router.patch("/docs/:id", authenticate, updateSchema, validate, ctrl.update);
router.delete("/docs/:id", authenticate, ctrl.remove);
router.post("/docs/:id/restore", authenticate, ctrl.restore);
router.post("/docs/:id/push-to-gitea", authenticate, ctrl.pushToGitea);

module.exports = router;
